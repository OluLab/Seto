import type { Tables } from "./database.types";

export type TaskRow = Tables<"tasks"> & {
  categories: { name: string; colour: string } | null;
  goals: { name: string } | null;
};
export const TASK_COLUMNS = "*, categories(name, colour), goals(name)" as const;

/** Earliest first, then timed before untimed, then most important. */
export function byDue(a: TaskRow, b: TaskRow) {
  return (
    (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
    (a.due_time ?? "99").localeCompare(b.due_time ?? "99") ||
    b.priority - a.priority ||
    a.created_at.localeCompare(b.created_at)
  );
}

export function groupTasks(tasks: TaskRow[], today: string) {
  const sorted = tasks.toSorted(byDue);
  return {
    overdue: sorted.filter((t) => t.due_date && t.due_date < today),
    today: sorted.filter((t) => t.due_date === today),
    upcoming: sorted.filter((t) => t.due_date && t.due_date > today),
    undated: sorted.filter((t) => !t.due_date),
  };
}
