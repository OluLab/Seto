"use client";

import { CalendarPlus, Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addTransaction, deleteGoal, deleteTransaction, saveGoal } from "@/actions/money";
import { useTaskEditor } from "@/components/tasks/task-editor";
import { ConfirmButton, ErrorText, Modal, TextField, useSubmit } from "@/components/ui";
import { formatDate, londonNow } from "@/lib/dates";
import { formatPence, penceToInput } from "@/lib/money";
import { button } from "@/lib/styles";

type Existing = { id: string; name: string; target_pence: number; target_date: string | null };

export function GoalButton({ goal }: { goal?: Existing }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={button.secondary}>
        {goal ? "Edit" : <><Plus size={18} aria-hidden="true" />New goal</>}
      </button>
      {open && <GoalForm goal={goal} onClose={() => setOpen(false)} />}
    </>
  );
}

function GoalForm({ goal, onClose }: { goal?: Existing; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(goal ? penceToInput(goal.target_pence) : "");
  const [targetDate, setTargetDate] = useState(goal?.target_date ?? "");
  const { pending, error, submit } = useSubmit();
  return (
    <Modal title={goal ? "Edit goal" : "New goal"} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => saveGoal({ name, target, targetDate: targetDate || null }, goal?.id), onClose);
        }}
      >
        <TextField label="Name" data-autofocus={goal ? undefined : true} maxLength={80} placeholder="Trip to Lagos" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Target (£)" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        <TextField label="Target date (optional)" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center justify-between gap-4">
          <button disabled={pending} className={button.primary}>Save</button>
          {goal && (
            <ConfirmButton
              label="Delete goal"
              question="Its deposits and withdrawals go too. Tasks linked to it stay, without the goal."
              confirm="Delete"
              run={() => deleteGoal(goal.id)}
              done={() => router.push("/money")}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}

export function GoalActions({ goalId, goalName, monthly, reached }: { goalId: string; goalName: string; monthly?: number; reached: boolean }) {
  const [kind, setKind] = useState<"deposit" | "withdrawal">();
  const editTask = useTaskEditor();
  return (
    <div className="mt-5 flex flex-wrap gap-3">
      <button type="button" onClick={() => setKind("deposit")} className={button.primary}>
        <Plus size={18} aria-hidden="true" />
        Deposit
      </button>
      <button type="button" onClick={() => setKind("withdrawal")} className={button.secondary}>
        <Minus size={18} aria-hidden="true" />
        Withdraw
      </button>
      {!reached && (
        <button
          type="button"
          onClick={() => editTask({ title: `Save for ${goalName}`.slice(0, 200), goalId, repeat: "monthly", amount: monthly ? penceToInput(monthly) : "" })}
          className={button.secondary}
        >
          <CalendarPlus size={18} aria-hidden="true" />
          Add savings task
        </button>
      )}
      {kind && <TransactionForm goalId={goalId} kind={kind} onClose={() => setKind(undefined)} />}
    </div>
  );
}

function TransactionForm({ goalId, kind, onClose }: { goalId: string; kind: "deposit" | "withdrawal"; onClose: () => void }) {
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => londonNow().date);
  const [note, setNote] = useState("");
  const { pending, error, submit } = useSubmit();
  return (
    <Modal title={kind === "deposit" ? "Log a deposit" : "Log a withdrawal"} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => addTransaction({ goalId, kind, amount, date, note }), onClose);
        }}
      >
        <TextField label="Amount (£)" data-autofocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <TextField label="Date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="Note (optional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="text-sm text-muted">This is a record. Seto doesn&apos;t move any money.</p>
        <ErrorText>{error}</ErrorText>
        <button disabled={pending} className={`${button.primary} self-start`}>Save</button>
      </form>
    </Modal>
  );
}

type Entry = { id: string; amount_pence: number; date: string; note: string };
export function LogEntry({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState(false);
  const { pending, error, submit } = useSubmit();
  const deposit = entry.amount_pence > 0;
  const date = formatDate(entry.date, { day: "numeric", month: "short", year: "numeric" });
  const amount = `${deposit ? "+" : "−"}${formatPence(Math.abs(entry.amount_pence))}`;
  return (
    <li className="flex items-center gap-3 border-b border-line py-2 pr-2 pl-5 last:border-0">
      <span className="min-w-0 flex-1">
        <span className="block break-words">{entry.note || (deposit ? "Deposit" : "Withdrawal")}</span>
        <span className="block text-sm text-muted">{date}</span>
      </span>
      <span className="font-medium tabular-nums">{amount}</span>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Remove ${amount} on ${date}`} className="grid size-11 place-items-center rounded-xl text-muted hover:bg-tint">
        <Trash2 size={18} aria-hidden="true" />
      </button>
      {open && (
        <Modal title="Remove from log" onClose={() => setOpen(false)}>
          <p className="text-muted">Remove {amount} from {date}? To correct it, remove it and add it again.</p>
          <ErrorText>{error}</ErrorText>
          <button type="button" disabled={pending} onClick={() => submit(() => deleteTransaction(entry.id), () => setOpen(false))} className={`${button.primary} mt-5`}>
            Remove
          </button>
        </Modal>
      )}
    </li>
  );
}
