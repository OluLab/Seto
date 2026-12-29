"use client";

import { ChevronDown, X } from "lucide-react";
import { useCallback, useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { COLOUR_NAMES, hex, type Colour } from "@/lib/colours";
import type { Result } from "@/lib/result";
import { button, inputClass } from "@/lib/styles";

/** A pop-up. On phones it sits at the top, so the keyboard can't cover it. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal(); // the browser traps focus inside and restores it afterwards
    // Without this the close button gets focus, and typing goes nowhere.
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="mx-auto mt-[calc(env(safe-area-inset-top)+0.75rem)] max-h-[calc(100dvh-5rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-ink backdrop:bg-[#0b0a24]/50 md:mt-20 md:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={heading} className="text-xl">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-m-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-tint">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

/** Runs a save: shows it's busy, shows why it failed, and keeps what you typed. */
export function useSubmit() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const submit = useCallback(<T,>(run: () => Promise<Result<T>>, done?: (result: T) => void) => {
    start(async () => {
      setError(undefined);
      try {
        const result = await run();
        if (result.ok) done?.(result);
        else setError(result.error);
      } catch {
        setError("Couldn't reach Seto. Check your connection and try again.");
      }
    });
  }, []);
  return { pending, error, submit };
}

export function ErrorText({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  ) : null;
}

export function Field({ label, children }: { label: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export function TextField({ label, ...input }: { label: string } & React.ComponentProps<"input">) {
  return <Field label={label}>{(id) => <input id={id} {...input} className={inputClass} />}</Field>;
}

export function SelectField({ label, children, ...select }: { label: string } & React.ComponentProps<"select">) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="relative">
          <select id={id} {...select} className={`${inputClass} pr-10`}>
            {children}
          </select>
          <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
        </div>
      )}
    </Field>
  );
}

export function NotesField({ label, ...area }: { label: string } & React.ComponentProps<"textarea">) {
  return <Field label={label}>{(id) => <textarea id={id} rows={3} {...area} className={`${inputClass} h-auto py-3`} />}</Field>;
}

export function ColourPicker({ value, onChange }: { value: Colour; onChange: (colour: Colour) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Colour</legend>
      <div className="-ml-1.5 flex flex-wrap">
        {COLOUR_NAMES.map((colour) => (
          <label key={colour} className="grid size-11 cursor-pointer place-items-center" title={colour}>
            <input type="radio" name={name} checked={value === colour} onChange={() => onChange(colour)} className="peer sr-only" aria-label={colour} />
            <span
              className="size-7 rounded-full ring-ink ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-action"
              style={{ background: hex(colour) }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Asks before doing something that can't be undone. */
export function ConfirmButton({ label, question, confirm, run, done }: { label: string; question: string; confirm: string; run: () => Promise<Result>; done?: () => void }) {
  const [open, setOpen] = useState(false);
  const { pending, error, submit } = useSubmit();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={button.danger}>
        {label}
      </button>
      {open && (
        <Modal title={label} onClose={() => setOpen(false)}>
          <p className="text-muted">{question}</p>
          <ErrorText>{error}</ErrorText>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                submit(run, () => {
                  setOpen(false);
                  done?.();
                })
              }
              className={button.primary}
            >
              {confirm}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={button.secondary}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
