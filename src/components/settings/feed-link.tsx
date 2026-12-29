"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { resetFeed } from "@/actions/calendar";
import { ConfirmButton, ErrorText, useSubmit } from "@/components/ui";
import { button, card, inputClass } from "@/lib/styles";

export function FeedLink({ url }: { url: string | null }) {
  const { pending, error, submit } = useSubmit();
  const [copied, setCopied] = useState(false);
  if (!url) {
    return (
      <>
        <p className="mt-1 text-muted">Show your Seto events and tasks in Apple or Google Calendar.</p>
        <button type="button" disabled={pending} onClick={() => submit(resetFeed)} className={`${button.secondary} mt-4`}>
          Create private link
        </button>
        <ErrorText>{error}</ErrorText>
      </>
    );
  }
  return (
    <>
      <p className="mt-1 text-muted">Show your Seto events and tasks in Apple or Google Calendar. Treat this link like a password: anyone who has it can read them.</p>
      <div className={`mt-4 space-y-4 p-5 ${card}`}>
        <input readOnly aria-label="Private calendar link" value={url} onFocus={(e) => e.target.select()} className={`${inputClass} text-ellipsis`} />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(url).then(
                () => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                },
                () => {}, // not allowed; the link is still there to select
              )
            }
            className={button.primary}
          >
            {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            {copied ? "Copied" : "Copy link"}
          </button>
          <a href={url.replace(/^https?:/, "webcal:")} className={button.secondary}>Add to Apple Calendar</a>
          <ConfirmButton label="Reset link" question="The current link stops working straight away. You'll need to add the new one to your calendar apps." confirm="Reset" run={resetFeed} />
        </div>
        <p className="text-sm text-muted">
          For Google, use a computer: next to Other calendars choose + and From URL, then paste it. Google decides how often to check, so changes can take a day to show.
        </p>
      </div>
    </>
  );
}
