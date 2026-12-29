"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { undoCompletion } from "@/actions/tasks";
import { ErrorText, Modal, useSubmit } from "@/components/ui";
import { formatPence } from "@/lib/money";
import { button } from "@/lib/styles";

type Props = { id: string; title: string; time: string; deposit: { pence: number; goal: string } | null };

export function CompletedItem({ id, title, time, deposit }: Props) {
  const [asking, setAsking] = useState(false);
  const { pending, error, submit } = useSubmit();
  const undo = (removeDeposit: boolean) => submit(() => undoCompletion(id, removeDeposit), () => setAsking(false));
  return (
    <li className="flex items-start gap-1 border-b border-line py-1 pr-4 pl-1 last:border-0">
      <button type="button" disabled={pending} onClick={() => (deposit ? setAsking(true) : undo(false))} aria-label={`Mark ${title} as not done`} className="grid size-11 shrink-0 place-items-center disabled:opacity-50">
        <span className="grid size-6 place-items-center rounded-full bg-action text-on-action">
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </span>
      </button>
      <div className="min-w-0 flex-1 py-2.5">
        <p className="break-words text-muted">{title}</p>
        {deposit && <p className="text-sm text-muted">{formatPence(deposit.pence)} saved to {deposit.goal}</p>}
        {!asking && <ErrorText>{error}</ErrorText>}
      </div>
      <span className="py-2.5 text-sm text-muted">{time}</span>
      {asking && deposit && (
        <Modal title="Mark as not done" onClose={() => setAsking(false)}>
          <p className="text-muted">You logged {formatPence(deposit.pence)} to {deposit.goal} when you did this. Remove that deposit too?</p>
          <ErrorText>{error}</ErrorText>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" disabled={pending} onClick={() => undo(true)} className={button.primary}>Remove deposit</button>
            <button type="button" disabled={pending} onClick={() => undo(false)} className={button.secondary}>Keep deposit</button>
          </div>
        </Modal>
      )}
    </li>
  );
}
