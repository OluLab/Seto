"use server";

import { revalidatePath } from "next/cache";
import { dayOfMonth, londonNow } from "@/lib/dates";
import { nextDue, type Repeat } from "@/lib/recurrence";
import { parsePounds } from "@/lib/money";
import { fail, validate, type Result } from "@/lib/result";
import { createClient, requireUser } from "@/lib/supabase/server";
import { categorySchema, id as idSchema, taskSchema, type CategoryInput, type TaskInput } from "@/lib/validation";

// Tasks show on every screen, so any change refreshes them all.
const refresh = () => revalidatePath("/", "layout");

export async function saveTask(input: TaskInput, id?: string): Promise<Result> {
  await requireUser();
  const { data, failure } = validate(taskSchema, input);
  if (!data) return failure;
  if (id && !idSchema.safeParse(id).success) return fail();
  const supabase = await createClient();

  // A task aiming for the 31st may be sitting on 28 February. Keep the 31 unless the
  // date itself was changed.
  let repeatDay = data.dueDate ? dayOfMonth(data.dueDate) : null;
  if (id) {
    const { data: current } = await supabase.from("tasks").select("due_date, repeat, repeat_day").eq("id", id).maybeSingle();
    if (!current) return fail("That task has been deleted.");
    if (current.repeat === "monthly" && current.due_date === data.dueDate) repeatDay = current.repeat_day;
  }
  const row = {
    title: data.title,
    notes: data.notes,
    due_date: data.dueDate,
    due_time: data.dueTime,
    priority: data.priority,
    category_id: data.categoryId,
    repeat: data.repeat,
    repeat_day: repeatDay,
    goal_id: data.goalId,
    amount_pence: data.goalId ? parsePounds(data.amount) : null,
  };
  const { error } = id
    ? await supabase.from("tasks").update(row).eq("id", id)
    : await supabase.from("tasks").insert(row);
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function deleteTask(id: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).from("tasks").delete().eq("id", id);
  if (error) return fail();
  refresh();
  return { ok: true };
}

export type Deposit = { goal: string; pence: number };

/** `due` is the date you saw when you ticked it, so a second tap can't tick the next one. */
export async function completeTask(id: string, due: string | null): Promise<Result<{ completionId: string | null; deposit?: Deposit }>> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const supabase = await createClient();
  const { data: task } = await supabase.from("tasks").select("*, goals(name)").eq("id", id).maybeSingle();
  if (!task) return fail("That task has been deleted.");

  const next = due ? nextDue({ due, repeat: task.repeat as Repeat, day: task.repeat_day }, londonNow().date) : null;
  const { data: completionId, error } = await supabase.rpc("complete_task", {
    p_task: id,
    p_occurrence: due as string,
    p_next: next as string,
  });
  if (error) return fail();
  refresh();
  const deposit = completionId && task.goals && task.amount_pence ? { goal: task.goals.name, pence: task.amount_pence } : undefined;
  return { ok: true, completionId, deposit };
}

export async function undoCompletion(id: string, removeDeposit: boolean): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).rpc("undo_completion", { p_completion: id, p_remove_deposit: removeDeposit });
  if (error?.message === "balance_below_zero") return fail("You've since withdrawn that money, so the deposit can't be removed.");
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function logDeposit(completionId: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(completionId).success) return fail();
  const supabase = await createClient();
  const { data } = await supabase.from("task_completions").select("title, tasks(goal_id, amount_pence)").eq("id", completionId).maybeSingle();
  if (!data?.tasks?.goal_id || !data.tasks.amount_pence) return fail("That task isn't linked to a goal any more.");
  const { error } = await supabase.from("goal_transactions").insert({
    goal_id: data.tasks.goal_id,
    amount_pence: data.tasks.amount_pence,
    date: londonNow().date,
    note: data.title,
    completion_id: completionId,
  });
  // 23505 means it's already logged, which is what was asked for.
  if (error && error.code !== "23505") return fail();
  refresh();
  return { ok: true };
}

export async function saveCategory(input: CategoryInput, id?: string): Promise<Result> {
  await requireUser();
  const { data, failure } = validate(categorySchema, input);
  if (!data) return failure;
  if (id && !idSchema.safeParse(id).success) return fail();
  const table = (await createClient()).from("categories");
  const { error } = id ? await table.update(data).eq("id", id) : await table.insert(data);
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).from("categories").delete().eq("id", id);
  if (error) return fail();
  refresh();
  return { ok: true };
}
