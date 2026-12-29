"use client";

import { Eye, EyeOff, Plus, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addLink, removeLink, updateLink } from "@/actions/calendar";
import { requestRefresh } from "@/components/calendar/refresh-links";
import { ColourPicker, ConfirmButton, ErrorText, Modal, TextField, useSubmit } from "@/components/ui";
import { hex, type Colour } from "@/lib/colours";
import { button, card } from "@/lib/styles";

export type LinkInfo = { id: string; name: string; colour: string; hidden: boolean; last_error: string | null; updated: string };

export function CalendarLinks({ links }: { links: LinkInfo[] }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<LinkInfo>();
  return (
    <>
      <p className="mt-1 text-muted">See your other calendars in Seto. It can only read them.</p>
      {links.length > 0 && (
        <ul className={`mt-4 divide-y divide-line ${card}`}>
          {links.map((link) => (
            <LinkRow key={link.id} link={link} onEdit={() => setEditing(link)} />
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setAdding(true)} className={`${button.secondary} mt-4`}>
        <Plus size={18} aria-hidden="true" />
        Link a calendar
      </button>
      {adding && <AddLink onClose={() => setAdding(false)} />}
      {editing && <EditLink link={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

const icon = "grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-tint disabled:opacity-60";

function LinkRow({ link, onEdit }: { link: LinkInfo; onEdit: () => void }) {
  const router = useRouter();
  const refresh = useSubmit();
  const toggle = useSubmit();
  const { id, name, colour, hidden } = link;
  return (
    <li className="py-2 pr-2 pl-5">
      <div className="flex items-center gap-1">
        <button type="button" onClick={onEdit} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ background: hex(colour) }} />
          <span className="min-w-0">
            <span className="block break-words">{name}</span>
            <span className="block text-sm text-muted">{hidden ? "Hidden" : refresh.pending ? "Updating…" : link.updated}</span>
          </span>
        </button>
        <button
          type="button"
          disabled={refresh.pending}
          aria-label={`Refresh ${name}`}
          onClick={() =>
            refresh.submit(async () => {
              await requestRefresh(id);
              return { ok: true };
            }, () => router.refresh())
          }
          className={icon}
        >
          <RefreshCw size={18} className={refresh.pending ? "animate-spin" : ""} aria-hidden="true" />
        </button>
        <button type="button" disabled={toggle.pending} aria-label={`${hidden ? "Show" : "Hide"} ${name}`} onClick={() => toggle.submit(() => updateLink(id, { name, colour, hidden: !hidden }))} className={icon}>
          {hidden ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      <ErrorText>{refresh.error ?? toggle.error ?? link.last_error ?? undefined}</ErrorText>
    </li>
  );
}

function AddLink({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [colour, setColour] = useState<Colour>("coral");
  const { pending, error, submit } = useSubmit();
  return (
    <Modal title="Link a calendar" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => addLink({ name, url, colour }), onClose);
        }}
      >
        <TextField label="Name" data-autofocus maxLength={60} placeholder="Uni timetable" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Calendar link" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off" placeholder="https:// or webcal://" value={url} onChange={(e) => setUrl(e.target.value)} />
        <details className="text-sm text-muted">
          <summary className="cursor-pointer py-1 font-medium">Where do I find it?</summary>
          <ul className="mt-2 list-disc space-y-2 pl-5">
            <li><b>Google</b> (on a computer): open Settings, pick the calendar, then copy &ldquo;Secret address in iCal format&rdquo; under Integrate calendar.</li>
            <li><b>Apple</b>: in Calendar, tap the info button by an iCloud calendar, turn on Public Calendar, then Share Link.</li>
            <li><b>Outlook</b> (on the web): open Settings, Calendar, Shared calendars, publish the calendar, then copy the ICS link.</li>
          </ul>
        </details>
        <ColourPicker value={colour} onChange={setColour} />
        <p className="text-sm text-muted">Anyone with this link can read that calendar, so Seto encrypts it and never shows it again.</p>
        <ErrorText>{error}</ErrorText>
        <button disabled={pending} className={`${button.primary} self-start`}>{pending ? "Checking the link…" : "Link calendar"}</button>
      </form>
    </Modal>
  );
}

function EditLink({ link, onClose }: { link: LinkInfo; onClose: () => void }) {
  const [name, setName] = useState(link.name);
  const [colour, setColour] = useState(link.colour as Colour);
  const { pending, error, submit } = useSubmit();
  return (
    <Modal title="Edit calendar" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => updateLink(link.id, { name, colour, hidden: link.hidden }), onClose);
        }}
      >
        <TextField label="Name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <ColourPicker value={colour} onChange={setColour} />
        <ErrorText>{error}</ErrorText>
        <div className="flex items-center justify-between gap-4">
          <button disabled={pending} className={button.primary}>Save</button>
          <ConfirmButton label="Remove calendar" question="Its events leave Seto. The calendar itself isn't touched." confirm="Remove" run={() => removeLink(link.id)} done={onClose} />
        </div>
      </form>
    </Modal>
  );
}
