"use client";

import { Plus } from "lucide-react";
import { createContext, Suspense, use, useCallback, useContext, useState } from "react";
import { flushSync } from "react-dom";
import { deleteTask, saveTask } from "@/actions/tasks";
import { ConfirmButton, ErrorText, Modal, NotesField, SelectField, TextField, useSubmit } from "@/components/ui";
import { addDays, londonNow } from "@/lib/dates";
import { penceToInput } from "@/lib/money";
import { button, chip, inputClass } from "@/lib/styles";
import type { TaskRow } from "@/lib/tasks";
import type { TaskInput } from "@/lib/validation";

export type EditorOptions = { categories: { id: string; name: string }[]; goals: { id: string; name: string }[] };
type Draft = Partial<TaskInput> & { id?: string };

const Context = createContext<(draft?: Draft) => void>(() => {});
export const useTaskEditor = () => useContext(Context);

export const draftFrom = (task: TaskRow): Draft => ({
  id: task.id,
  title: task.title,
  notes: task.notes,
  dueDate: task.due_date,
  dueTime: task.due_time?.slice(0, 5) ?? null,
  priority: task.priority,
  categoryId: task.category_id,
  repeat: task.repeat as TaskInput["repeat"],
  goalId: task.goal_id,
  amount: task.amount_pence ? penceToInput(task.amount_pence) : "",
});

/** Holds the + button and the one task form that every screen shares. */
export function TaskEditorProvider({ options, children }: { options: Promise<EditorOptions>; children: React.ReactNode }) {
  const [draft, setDraft] = useState<Draft>();
  // flushSync shows the form within the tap itself. iPhones only bring up the
  // keyboard if the text box is focused before the tap has finished.
  const open = useCallback((next: Draft = {}) => flushSync(() => setDraft({ dueDate: londonNow().date, ...next })), []);
  return (
    <Context value={open}>
      {children}
      <button
        type="button"
        onClick={() => open()}
        aria-label="Add task"
        className="fixed right-5 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-10 grid size-14 place-items-center rounded-full bg-amber text-[#1d1b4f] shadow-lg md:right-8 md:bottom-8"
      >
        <Plus size={26} aria-hidden="true" />
      </button>
      {draft && <TaskForm draft={draft} options={options} onClose={() => setDraft(undefined)} />}
    </Context>
  );
}

function TaskForm({ draft, options, onClose }: { draft: Draft; options: Promise<EditorOptions>; onClose: () => void }) {
  const [task, setTask] = useState<TaskInput>({
    title: "", notes: "", dueDate: null, dueTime: null, priority: 0, categoryId: null, repeat: "none", goalId: null, amount: "", ...draft,
  });
  const [more, setMore] = useState(Boolean(draft.id || draft.goalId));
  const { pending, error, submit } = useSubmit();
  const set = (change: Partial<TaskInput>) => setTask((t) => ({ ...t, ...change }));
  const today = londonNow().date;
  const tomorrow = addDays(today, 1);
  const other = task.dueDate && task.dueDate !== today && task.dueDate !== tomorrow;

  return (
    <Modal title={draft.id ? "Edit task" : "New task"} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const { title, notes, dueDate, dueTime, priority, categoryId, repeat, goalId, amount } = task;
          submit(() => saveTask({ title, notes, dueDate, dueTime, priority, categoryId, repeat, goalId, amount }, draft.id), onClose);
        }}
      >
        <input
          aria-label="Title"
          placeholder="What needs doing?"
          data-autofocus={draft.id ? undefined : true}
          enterKeyHint="done"
          maxLength={200}
          value={task.title}
          onChange={(e) => set({ title: e.target.value })}
          className={inputClass}
        />
        <div role="group" aria-label="When" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={task.dueDate === today} onClick={() => set({ dueDate: today })} className={chip(task.dueDate === today)}>
            Today
          </button>
          <button type="button" aria-pressed={task.dueDate === tomorrow} onClick={() => set({ dueDate: tomorrow })} className={chip(task.dueDate === tomorrow)}>
            Tomorrow
          </button>
          <button type="button" aria-pressed={!task.dueDate} onClick={() => set({ dueDate: null, dueTime: null, repeat: "none" })} className={chip(!task.dueDate)}>
            No date
          </button>
          <input
            type="date"
            aria-label="Due date"
            value={task.dueDate ?? ""}
            onChange={(e) => set(e.target.value ? { dueDate: e.target.value } : { dueDate: null, dueTime: null, repeat: "none" })}
            className={`h-11 min-w-0 appearance-none rounded-full border bg-canvas px-4 text-base ${other ? "border-action" : "border-line"}`}
          />
        </div>

        {more ? (
          <>
            {task.dueDate && (
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Time (optional)" type="time" value={task.dueTime ?? ""} onChange={(e) => set({ dueTime: e.target.value || null })} />
                <SelectField label="Repeat" value={task.repeat} onChange={(e) => set({ repeat: e.target.value as TaskInput["repeat"] })}>
                  <option value="none">Never</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </SelectField>
              </div>
            )}
            <SelectField label="Priority" value={task.priority} onChange={(e) => set({ priority: Number(e.target.value) })}>
              <option value={0}>None</option>
              <option value={1}>Low</option>
              <option value={2}>Medium</option>
              <option value={3}>High</option>
            </SelectField>
            <Suspense fallback={<p className="text-sm text-muted">Loading categories and goals…</p>}>
              <Choices options={options} task={task} set={set} />
            </Suspense>
            <NotesField label="Notes" maxLength={5000} value={task.notes} onChange={(e) => set({ notes: e.target.value })} />
          </>
        ) : (
          <button type="button" onClick={() => setMore(true)} className="self-start py-2.5 font-medium text-muted underline underline-offset-4">
            More options
          </button>
        )}

        <ErrorText>{error}</ErrorText>
        <div className="flex items-center justify-between gap-4">
          <button disabled={pending} className={`${button.primary} min-w-28`}>
            {pending ? "Saving…" : "Save"}
          </button>
          {draft.id && (
            <ConfirmButton
              label="Delete task"
              question={task.repeat === "none" ? "This can't be undone." : "This stops it repeating too. Times you've already done it stay in your history."}
              confirm="Delete"
              run={() => deleteTask(draft.id!)}
              done={onClose}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}

function Choices({ options, task, set }: { options: Promise<EditorOptions>; task: TaskInput; set: (change: Partial<TaskInput>) => void }) {
  const { categories, goals } = use(options);
  return (
    <>
      {categories.length > 0 && (
        <SelectField label="Category" value={task.categoryId ?? ""} onChange={(e) => set({ categoryId: e.target.value || null })}>
          <option value="">None</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </SelectField>
      )}
      {goals.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <SelectField label="Savings goal" value={task.goalId ?? ""} onChange={(e) => set({ goalId: e.target.value || null })}>
            <option value="">None</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </SelectField>
          {task.goalId && <TextField label="Amount (£)" inputMode="decimal" value={task.amount} onChange={(e) => set({ amount: e.target.value })} />}
        </div>
      )}
    </>
  );
}
