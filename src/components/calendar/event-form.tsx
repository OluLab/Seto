"use client";

import { useState } from "react";
import { deleteEvent, saveEvent } from "@/actions/calendar";
import { ConfirmButton, ErrorText, Modal, NotesField, SelectField, TextField, useSubmit } from "@/components/ui";
import { clock, type EventRow } from "@/lib/calendar";
import { addDays, diffDays } from "@/lib/dates";
import { button } from "@/lib/styles";
import type { EventInput } from "@/lib/validation";

export function newEvent(date: string, hour: number): EventInput {
  const start = Math.min(hour, 22) * 60;
  return { title: "", notes: "", location: "", allDay: false, startDate: date, startTime: clock(start), endDate: date, endTime: clock(start + 60), repeat: "none", repeatUntil: null };
}

const toInput = (e: EventRow): EventInput => ({
  title: e.title,
  notes: e.notes,
  location: e.location,
  allDay: e.all_day,
  startDate: e.starts_at.slice(0, 10),
  startTime: e.all_day ? "09:00" : e.starts_at.slice(11, 16),
  endDate: e.ends_at.slice(0, 10),
  endTime: e.all_day ? "10:00" : e.ends_at.slice(11, 16),
  repeat: e.repeat as EventInput["repeat"],
  repeatUntil: e.repeat_until,
});

const minutesOf = (date: string, time: string) => diffDays("2000-01-01", date) * 1440 + Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** `on` is the date you tapped, which matters when deleting one of a series. */
export function EventForm({ initial, existing, on, onClose }: { initial?: EventInput; existing?: EventRow; on?: string; onClose: () => void }) {
  const [event, setEvent] = useState<EventInput>(() => initial ?? toInput(existing!));
  const { pending, error, submit } = useSubmit();
  const set = (change: Partial<EventInput>) => setEvent((e) => ({ ...e, ...change }));
  const repeats = existing && existing.repeat !== "none";

  /** Moving the start keeps the length the same. */
  function moveStart(startDate: string, startTime: string) {
    const length = minutesOf(event.endDate, event.endTime) - minutesOf(event.startDate, event.startTime);
    const end = startDate && startTime ? minutesOf(startDate, startTime) + length : NaN;
    if (Number.isNaN(end)) return set({ startDate, startTime }); // still typing
    set({ startDate, startTime, endDate: addDays("2000-01-01", Math.floor(end / 1440)), endTime: clock(((end % 1440) + 1440) % 1440) });
  }

  return (
    <Modal title={existing ? "Edit event" : "New event"} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(() => saveEvent(event, existing?.id), onClose);
        }}
      >
        <TextField label="Title" data-autofocus={existing ? undefined : true} maxLength={200} value={event.title} onChange={(e) => set({ title: e.target.value })} />
        <label className="flex min-h-11 items-center gap-3 font-medium">
          <input type="checkbox" checked={event.allDay} onChange={(e) => set({ allDay: e.target.checked })} className="size-5 accent-action" />
          All day
        </label>
        {repeats && <p className="text-sm text-muted">Changes apply to every repeat. The dates here are the first one.</p>}
        <div className={`grid gap-3 ${event.allDay ? "" : "grid-cols-[3fr_2fr]"}`}>
          <TextField label="Starts" type="date" required value={event.startDate} onChange={(e) => moveStart(e.target.value, event.startTime)} />
          {!event.allDay && <TextField label="Start time" type="time" required value={event.startTime} onChange={(e) => moveStart(event.startDate, e.target.value)} />}
          <TextField label="Ends" type="date" required value={event.endDate} onChange={(e) => set({ endDate: e.target.value })} />
          {!event.allDay && <TextField label="End time" type="time" required value={event.endTime} onChange={(e) => set({ endTime: e.target.value })} />}
        </div>
        <SelectField label="Repeat" value={event.repeat} onChange={(e) => set({ repeat: e.target.value as EventInput["repeat"] })}>
          <option value="none">Never</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </SelectField>
        {event.repeat !== "none" && (
          <TextField label="Stop repeating after (optional)" type="date" value={event.repeatUntil ?? ""} onChange={(e) => set({ repeatUntil: e.target.value || null })} />
        )}
        <TextField label="Location" maxLength={300} value={event.location} onChange={(e) => set({ location: e.target.value })} />
        <NotesField label="Notes" maxLength={5000} value={event.notes} onChange={(e) => set({ notes: e.target.value })} />
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <button disabled={pending} className={`${button.primary} min-w-28`}>
            {pending ? "Saving…" : "Save"}
          </button>
          {existing && repeats && on && (
            <ConfirmButton label="Delete this one" question="The other repeats stay." confirm="Delete" run={() => deleteEvent(existing.id, on)} done={onClose} />
          )}
          {existing && (
            <ConfirmButton
              label={repeats ? "Delete all" : "Delete event"}
              question={repeats ? "This removes every repeat, past and future." : "This can't be undone."}
              confirm="Delete"
              run={() => deleteEvent(existing.id)}
              done={onClose}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}
