import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarBoard, type View } from "@/components/calendar/calendar-board";
import { RefreshLinks } from "@/components/calendar/refresh-links";
import { Loading } from "@/components/loading";
import { loadItems } from "@/lib/calendar-data";
import { isStale } from "@/lib/calendar-links";
import { addDays, isDate, londonNow, maxDate, minDate, monthGrid, weekDays } from "@/lib/dates";
import { createClient, must, requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <Suspense
      fallback={
        <>
          <h1 className="text-3xl">Calendar</h1>
          <Loading rows={8} />
        </>
      }
    >
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}

async function Calendar({ searchParams }: Pick<PageProps<"/calendar">, "searchParams">) {
  await requireUser();
  const query = await searchParams;
  const supabase = await createClient();
  const now = londonNow();
  const view: View = query.view === "week" ? "week" : "month";
  const wanted = typeof query.date === "string" && isDate(query.date) ? query.date : now.date;
  const date = wanted > "1970" && wanted < "2200" ? wanted : now.date;

  // The phone's agenda runs two weeks from the chosen day, so load that as well.
  const shown = view === "month" ? monthGrid(date) : weekDays(date);
  const from = minDate(shown[0], weekDays(date)[0]);
  const to = maxDate(shown.at(-1)!, addDays(date, 13));
  const [items, links] = await Promise.all([
    loadItems(from, to),
    must(supabase.from("calendar_links").select("last_attempt_at, last_error, hidden")),
  ]);
  const active = links.filter((l) => !l.hidden);

  return (
    <>
      <CalendarBoard view={view} date={date} now={now} items={items} />
      <p className="mt-5 text-sm text-muted">
        {active.some((l) => l.last_error) && "A linked calendar didn't update, so its events may be old. "}
        <Link href="/settings#calendars" className="underline underline-offset-4">
          {links.length ? "Manage linked calendars" : "Link your Google, Apple or Outlook calendar"}
        </Link>
      </p>
      <RefreshLinks stale={active.some(isStale)} />
    </>
  );
}
