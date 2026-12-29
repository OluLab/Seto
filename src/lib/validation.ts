import { z } from "zod";
import { COLOUR_NAMES } from "./colours";
import { isDate } from "./dates";
import { parsePounds } from "./money";

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);
const named = (what: string, max: number) => text(max).min(1, `Add ${what}.`);
const date = z.string().refine(isDate, "Pick a real date.");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a real time.");
const colour = z.enum(COLOUR_NAMES);
export const id = z.uuid();

/** Text in pounds in, whole pence out. */
const amount = z.string().transform((value, context) => {
  const pence = parsePounds(value);
  if (pence === null) {
    context.addIssue({ code: "custom", message: "Enter an amount in pounds, like 50 or 12.50." });
    return z.NEVER;
  }
  return pence;
});

export const taskSchema = z
  .object({
    title: named("a title", 200),
    notes: text(5000),
    dueDate: date.nullable(),
    dueTime: time.nullable(),
    priority: z.number().int().min(0).max(3),
    categoryId: id.nullable(),
    repeat: z.enum(["none", "daily", "weekly", "monthly"]),
    goalId: id.nullable(),
    amount: z.string(),
  })
  .refine((t) => t.dueDate || !t.dueTime, "Pick a date to go with the time.")
  .refine((t) => t.dueDate || t.repeat === "none", "Pick a date for it to start repeating.")
  .refine((t) => !t.goalId || parsePounds(t.amount) !== null, "Enter how much to move, like 50 or 12.50.");
export type TaskInput = z.input<typeof taskSchema>;

export const eventSchema = z
  .object({
    title: named("a title", 200),
    notes: text(5000),
    location: text(300),
    allDay: z.boolean(),
    startDate: date,
    startTime: time,
    endDate: date,
    endTime: time,
    repeat: z.enum(["none", "daily", "weekly", "monthly", "yearly"]),
    repeatUntil: date.nullable(),
  })
  .refine(
    (e) => e.endDate > e.startDate || (e.endDate === e.startDate && (e.allDay || e.endTime >= e.startTime)),
    "It can't end before it starts.",
  )
  .refine((e) => e.repeat === "none" || !e.repeatUntil || e.repeatUntil >= e.startDate, "It can't stop repeating before it starts.");
export type EventInput = z.input<typeof eventSchema>;

export const goalSchema = z.object({ name: named("a name", 80), target: amount, targetDate: date.nullable() });
export type GoalInput = z.input<typeof goalSchema>;

export const transactionSchema = z.object({
  goalId: id,
  kind: z.enum(["deposit", "withdrawal"]),
  amount,
  date,
  note: text(200),
});
export type TransactionInput = z.input<typeof transactionSchema>;

export const categorySchema = z.object({ name: named("a name", 40), colour });
export type CategoryInput = z.input<typeof categorySchema>;

export const newLinkSchema = z.object({
  name: named("a name", 60),
  colour,
  url: z.string().trim().min(1, "Paste the calendar's link.").max(2000, "That link is too long."),
});
export const linkSchema = z.object({ name: named("a name", 60), colour, hidden: z.boolean() });
