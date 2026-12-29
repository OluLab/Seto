"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { draftFrom, useTaskEditor } from "@/components/tasks/task-editor";
import { Modal } from "@/components/ui";
import { clock, isBanner, layoutDay, on, timeLabel, whenLabel, type CalendarItem } from "@/lib/calendar";
import { hex } from "@/lib/colours";
import { addDays, addMonths, formatDate, friendlyDate, monthGrid, startOfMonth, weekDays } from "@/lib/dates";
import { button, card } from "@/lib/styles";
import type { EventInput } from "@/lib/validation";
import { EventForm, newEvent } from "./event-form";
import { ItemDetails, TaskMark } from "./item-row";

export type View = "month" | "week";
type Props = { view: View; date: string; now: { date: string; time: string }; items: CalendarItem[] };
type Inner = Props & { open: (item: CalendarItem) => void; create: (date: string, hour: number) => void };

const HOUR = 48; // pixels
const link = (view: View, date: string) => `/calendar?view=${view}&date=${date}`;
const longDay = (day: string) => formatDate(day, { weekday: "long", day: "numeric", month: "long" });
const arrow = "grid size-11 place-items-center rounded-xl hover:bg-tint";

export function CalendarBoard(props: Props) {
  const { view, date, now } = props;
  const editTask = useTaskEditor();
  const [creating, setCreating] = useState<EventInput>();
  const [opened, setOpened] = useState<CalendarItem>();
  const inner: Inner = {
    ...props,
    open: (item) => (item.kind === "task" ? editTask(draftFrom(item.task)) : setOpened(item)),
    create: (day, hour) => setCreating(newEvent(day, hour)),
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl">Calendar</h1>
        <button type="button" onClick={() => inner.create(date, Number(now.time.slice(0, 2)) + 1)} className={button.secondary}>
          <Plus size={18} aria-hidden="true" />
          New event
        </button>
      </div>
      {/* Both are drawn and CSS picks one, because the server can't know the screen size. */}
      <div className="md:hidden">
        <Agenda {...inner} />
      </div>
      <div className="hidden md:block">
        <Toolbar {...inner} />
        {view === "month" ? <Month {...inner} /> : <Week {...inner} />}
      </div>

      {creating && <EventForm initial={creating} onClose={() => setCreating(undefined)} />}
      {opened?.kind === "event" && <EventForm existing={opened.event} on={opened.startDate} onClose={() => setOpened(undefined)} />}
      {opened?.kind === "external" && (
        <Modal title={opened.title} onClose={() => setOpened(undefined)}>
          <p>{whenLabel(opened)}</p>
          {opened.location && <p className="mt-2 break-words text-muted">{opened.location}</p>}
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: hex(opened.colour) }} />
            From {opened.calendar}. Change it in that calendar.
          </p>
        </Modal>
      )}
    </>
  );
}

function Toolbar({ view, date, now }: Inner) {
  const week = weekDays(date);
  const step = (n: number) => (view === "month" ? addMonths(startOfMonth(date), n) : addDays(date, 7 * n));
  const title =
    view === "month"
      ? formatDate(date, { month: "long", year: "numeric" })
      : `${formatDate(week[0], { day: "numeric", month: "short" })} – ${formatDate(week[6], { day: "numeric", month: "short", year: "numeric" })}`;
  return (
    <div className="mt-5 mb-3 flex items-center gap-1">
      <Link href={link(view, step(-1))} aria-label={`Previous ${view}`} className={arrow}>
        <ChevronLeft size={20} aria-hidden="true" />
      </Link>
      <Link href={link(view, step(1))} aria-label={`Next ${view}`} className={arrow}>
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
      <h2 className="ml-2 text-xl">{title}</h2>
      <Link href={link(view, now.date)} className="ml-3 inline-flex min-h-11 items-center rounded-xl px-3 font-medium text-muted hover:bg-tint">
        Today
      </Link>
      <div className="ml-auto flex rounded-xl border border-line p-1">
        {(["month", "week"] as const).map((v) => (
          <Link
            key={v}
            href={link(v, date)}
            aria-current={v === view ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-lg px-4 text-sm font-medium capitalize ${v === view ? "bg-action text-on-action" : "hover:bg-tint"}`}
          >
            {v}
          </Link>
        ))}
      </div>
    </div>
  );
}

// Tasks are outlined and events filled, so you can tell them apart without the colours.
const paint = (item: CalendarItem) =>
  item.kind === "task"
    ? { background: "var(--surface)", border: "1px solid var(--line)" }
    : { background: `color-mix(in srgb, ${hex(item.colour)} 24%, var(--surface))`, borderLeft: `3px solid ${hex(item.colour)}` };

function Chip({ item, day, open }: { item: CalendarItem; day: string; open: Inner["open"] }) {
  const time = item.start !== null && item.startDate === day ? clock(item.start) : "";
  return (
    <button type="button" onClick={() => open(item)} title={item.title} className="flex h-6 w-full items-center gap-1 rounded-md px-1.5 text-left text-xs" style={paint(item)}>
      {item.kind === "task" && <TaskMark colour={item.colour} />}
      {time && <span>{time}</span>}
      <span className="truncate font-medium">{item.title}</span>
    </button>
  );
}

function Month({ date, now, items, open }: Inner) {
  const days = monthGrid(date);
  return (
    <div className={`overflow-hidden ${card}`}>
      <div className="grid grid-cols-7 border-b border-line text-sm text-muted">
        {days.slice(0, 7).map((d) => (
          <div key={d} className="px-3 py-2">{formatDate(d, { weekday: "short" })}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const list = on(items, day);
          const room = list.length > 4 ? 3 : 4;
          const shade = day === now.date ? "bg-amber font-semibold text-[#1d1b4f]" : `hover:bg-tint ${day.slice(0, 7) === date.slice(0, 7) ? "" : "text-muted"}`;
          return (
            <div key={day} className={`min-h-32 min-w-0 space-y-1 border-line p-1.5 ${i % 7 ? "border-l" : ""} ${i > 6 ? "border-t" : ""}`}>
              <Link href={link("week", day)} aria-label={longDay(day)} aria-current={day === now.date ? "date" : undefined} className={`grid size-7 place-items-center rounded-full text-sm ${shade}`}>
                {Number(day.slice(8))}
              </Link>
              {list.slice(0, room).map((item) => (
                <Chip key={item.key} item={item} day={day} open={open} />
              ))}
              {list.length > room && (
                <Link href={link("week", day)} className="block rounded px-1.5 text-xs font-medium text-muted hover:underline">
                  {list.length - room} more
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Week({ date, now, items, open, create }: Inner) {
  const days = weekDays(date);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 7.5 * HOUR; // most days start around 8
  }, []);
  const columns = { gridTemplateColumns: "3.5rem repeat(7, minmax(0, 1fr))" };
  const nowTop = (Number(now.time.slice(0, 2)) + Number(now.time.slice(3)) / 60) * HOUR;

  return (
    <div ref={scroller} className={`h-[calc(100dvh-13rem)] min-h-96 overflow-y-scroll ${card}`}>
      <div className="sticky top-0 z-[2] grid border-b border-line bg-surface" style={columns}>
        <div />
        {days.map((day) => (
          <div key={day} className="min-w-0 space-y-1 border-l border-line p-1.5">
            <p className="flex items-center gap-1.5 text-sm text-muted">
              {formatDate(day, { weekday: "short" })}
              <span aria-current={day === now.date ? "date" : undefined} className={`grid size-7 place-items-center rounded-full ${day === now.date ? "bg-amber font-semibold text-[#1d1b4f]" : "text-ink"}`}>
                {Number(day.slice(8))}
              </span>
            </p>
            {on(items, day).filter(isBanner).map((item) => (
              <Chip key={item.key} item={item} day={day} open={open} />
            ))}
          </div>
        ))}
      </div>
      <div className="relative grid" style={{ ...columns, height: 24 * HOUR }}>
        <div className="relative" aria-hidden="true">
          {Array.from({ length: 23 }, (_, i) => (
            <span key={i} className="absolute right-2 -translate-y-1/2 text-xs text-muted" style={{ top: (i + 1) * HOUR }}>
              {clock((i + 1) * 60)}
            </span>
          ))}
        </div>
        {days.map((day) => (
          <div
            key={day}
            data-day={day}
            // Clicking an empty slot starts an event there. "New event" is the keyboard way.
            onClick={(e) => {
              if (e.target === e.currentTarget) create(day, Math.floor(e.nativeEvent.offsetY / HOUR));
            }}
            className="relative min-w-0 border-l border-line"
            style={{ backgroundImage: "linear-gradient(var(--line) 1px, transparent 1px)", backgroundSize: `100% ${HOUR}px`, backgroundPositionY: -1 }}
          >
            {layoutDay(items, day).map(({ item, top, height, column, columns: count }) => (
              <button
                key={item.key}
                type="button"
                onClick={() => open(item)}
                title={item.title}
                className="absolute flex flex-col overflow-hidden rounded-md px-1.5 py-0.5 text-left text-xs"
                style={{
                  ...paint(item),
                  top: (top / 60) * HOUR + 1,
                  height: (height / 60) * HOUR - 2,
                  left: `calc(${(column / count) * 100}% + 1px)`,
                  width: `calc(${100 / count}% - 3px)`,
                }}
              >
                <span className="flex max-w-full items-center gap-1 font-medium">
                  {item.kind === "task" && <TaskMark colour={item.colour} />}
                  <span className={height < 60 ? "truncate" : "min-w-0 break-words"}>{item.title}</span>
                </span>
                {height >= 45 && <span>{timeLabel(item, day)}</span>}
              </button>
            ))}
            {day === now.date && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-0.5 bg-amber" style={{ top: nowTop }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Phone: pick a day from the week, then read down through what's next. */
function Agenda({ view, date, now, items, open }: Inner) {
  const days = Array.from({ length: 14 }, (_, i) => addDays(date, i)).filter((day) => day === date || on(items, day).length > 0);
  const look = (day: string) =>
    day === date ? "bg-action font-semibold text-on-action" : day === now.date ? "font-semibold text-ink ring-2 ring-amber ring-inset" : "text-ink";
  return (
    <>
      <div className="mt-3 flex items-center">
        <h2 className="text-lg">{formatDate(date, { month: "long", year: "numeric" })}</h2>
        {date !== now.date && (
          <Link href={link(view, now.date)} className="ml-2 inline-flex min-h-11 items-center px-2 font-medium text-muted">
            Today
          </Link>
        )}
        <Link href={link(view, addDays(date, -7))} aria-label="Previous week" className={`${arrow} ml-auto`}>
          <ChevronLeft size={20} aria-hidden="true" />
        </Link>
        <Link href={link(view, addDays(date, 7))} aria-label="Next week" className={`${arrow} -mr-3`}>
          <ChevronRight size={20} aria-hidden="true" />
        </Link>
      </div>
      <div className="-mx-2 grid grid-cols-7">
        {weekDays(date).map((day) => (
          <Link key={day} href={link(view, day)} aria-label={longDay(day)} aria-current={day === date ? "date" : undefined} className="flex flex-col items-center gap-1 py-2 text-xs text-muted">
            {formatDate(day, { weekday: "narrow" })}
            <span className={`grid size-10 place-items-center rounded-full text-base ${look(day)}`}>{Number(day.slice(8))}</span>
            <span className={`size-1.5 rounded-full ${on(items, day).length ? "bg-muted" : ""}`} />
          </Link>
        ))}
      </div>
      <div className="mt-3 space-y-6">
        {days.map((day) => {
          const list = on(items, day);
          return (
            <section key={day}>
              <h2 className="mb-2 text-lg">{friendlyDate(day, now.date)}</h2>
              {list.length ? (
                <ul className={card}>
                  {list.map((item) => (
                    <li key={item.key} className="border-b border-line last:border-0">
                      <button type="button" onClick={() => open(item)} className="flex w-full items-start gap-3 p-4 text-left">
                        <ItemDetails item={item} day={day} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">Nothing on.</p>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
