"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(auth)/actions";

type Field = { name: string; label: string; type: "email" | "password"; autoComplete: string; hint?: string };

export function AuthForm({
  action,
  fields,
  submit,
  sent,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  /** Shown instead of the form once an email is on its way. */
  sent?: string;
}) {
  const [state, run, pending] = useActionState(action, {});

  if (state.sentTo) {
    return (
      <div role="status" className="rounded-2xl border border-line bg-surface p-5">
        <p className="font-medium">Check your email</p>
        <p className="mt-1 break-words text-muted">
          {sent} <span className="text-ink">{state.sentTo}</span>. It can take a minute, and may land in spam.
        </p>
      </div>
    );
  }

  return (
    <form action={run} noValidate className="flex flex-col gap-4">
      {fields.map(({ name, label, hint, ...input }) => {
        const error = state.fields?.[name]?.[0];
        return (
          <div key={name}>
            <label htmlFor={name} className="font-medium">
              {label}
            </label>
            <input
              id={name}
              name={name}
              {...input}
              defaultValue={name === "email" ? state.email : undefined}
              autoCapitalize="none"
              aria-invalid={Boolean(error)}
              aria-describedby={error || hint ? `${name}-note` : undefined}
              className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 text-base aria-invalid:border-danger"
            />
            {(error || hint) && (
              <p id={`${name}-note`} className={`mt-1.5 text-sm ${error ? "text-danger" : "text-muted"}`}>
                {error ?? hint}
              </p>
            )}
          </div>
        );
      })}
      {state.error && (
        <p role="alert" className="text-danger">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="mt-2 h-12 rounded-xl bg-action font-medium text-on-action disabled:opacity-60"
      >
        {pending ? "One moment…" : submit}
      </button>
    </form>
  );
}
