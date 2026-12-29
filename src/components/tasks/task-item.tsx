"use client";

import { Check, Flag, PiggyBank, Repeat } from "lucide-react";
import { useState, useTransition } from "react";
import { completeTask, logDeposit, undoCompletion } from "@/actions/tasks";
import { useToast } from "@/components/toast";
import { hex } from "@/lib/colours";
import { friendlyDate } from "@/lib/dates";
import { formatPence } from "@/lib/money";
import type { Result } from "@/lib/result";
import type { TaskRow } from "@/lib/tasks";
import { draftFrom, useTaskEditor } from "./task-editor";

const PRIORITY = ["", "Low", "Medium", "High"];

export function TaskItem({ task, today, showDate = false }: { task: TaskRow; today: string; showDate?: boolean }) {
  const edit = useTaskEditor();
  const toast = useToast();
  const [done, setDone] = useState(false);
  const [, start] = useTransition();
  const late = task.due_date !== null && task.due_date < today;

  /** For the buttons on the message, which outlive this row. */
  async function run(action: Promise<Result>, success?: string) {
    const result = await action.catch(() => ({ ok: false as const, error: "Couldn't reach Seto. Check your connection." }));
    if (!result.ok) toast({ message: result.error });
    else if (success) toast({ message: success });
  }

  function tick() {
    if (done) return;
    setDone(true); // shows straight away, without waiting for the server
    toast(null); // the last message's Undo belongs to a different task
    start(async () => {
      const result = await completeTask(task.id, task.due_date).catch(() => ({ ok: false as const, error: "Couldn't reach Seto. Check your connection." }));
      if (!result.ok) {
        setDone(false);
        return toast({ message: result.error });
      }
      const { completionId, deposit } = result;
      if (!completionId) return;
      const undo = { label: "Undo", run: () => void run(undoCompletion(completionId, true)) };
      if (deposit) {
        const amount = formatPence(deposit.pence);
        toast({
          message: `Done. Log ${amount} to ${deposit.goal}?`,
          sticky: true,
          actions: [{ label: "Log deposit", run: () => void run(logDeposit(completionId), `${amount} added to ${deposit.goal}.`) }, undo],
        });
      } else toast({ message: "Done.", actions: [undo] });
    });
  }

  return (
    <li className="flex items-start gap-1 border-b border-line py-1 pr-3 pl-1 last:border-0">
      <button type="button" onClick={tick} aria-label={`Complete ${task.title}`} aria-pressed={done} className="group grid size-11 shrink-0 place-items-center">
        <span className={`grid size-6 place-items-center rounded-full border-2 ${done ? "border-action bg-action text-on-action" : "border-muted group-hover:bg-tint"}`}>
          {done && <Check size={14} strokeWidth={3} aria-hidden="true" />}
        </span>
      </button>
      <button type="button" onClick={() => edit(draftFrom(task))} className="min-w-0 flex-1 rounded-lg py-2.5 text-left">
        <span className={`block break-words ${done ? "text-muted line-through" : ""}`}>{task.title}</span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted empty:hidden">
          {task.due_date && (showDate || late) && <span className={late ? "font-medium text-danger" : ""}>{friendlyDate(task.due_date, today)}</span>}
          {task.due_time && <span>{task.due_time.slice(0, 5)}</span>}
          {task.repeat !== "none" && (
            <span className="inline-flex items-center gap-1 capitalize">
              <Repeat size={13} aria-hidden="true" />
              {task.repeat}
            </span>
          )}
          {task.priority > 0 && (
            <span className={`inline-flex items-center gap-1 ${task.priority === 3 ? "font-medium text-ink" : ""}`}>
              <Flag size={13} fill={task.priority === 3 ? "currentColor" : "none"} aria-hidden="true" />
              {PRIORITY[task.priority]}
            </span>
          )}
          {task.categories && (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: hex(task.categories.colour) }} />
              {task.categories.name}
            </span>
          )}
          {task.goals && task.amount_pence && (
            <span className="inline-flex items-center gap-1">
              <PiggyBank size={14} aria-hidden="true" />
              {formatPence(task.amount_pence)} to {task.goals.name}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export function TaskList({ tasks, today, showDate }: { tasks: TaskRow[]; today: string; showDate?: boolean }) {
  return (
    <ul className="rounded-2xl border border-line bg-surface">
      {tasks.map((task) => (
        // The date is part of the key so a repeating task comes back unticked.
        <TaskItem key={`${task.id} ${task.due_date}`} task={task} today={today} showDate={showDate} />
      ))}
    </ul>
  );
}
