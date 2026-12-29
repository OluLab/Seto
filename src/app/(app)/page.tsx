import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ItemDetails } from "@/components/calendar/item-row";
import { RefreshLinks } from "@/components/calendar/refresh-links";
import { Loading } from "@/components/loading";
import { GoalProgress } from "@/components/money/progress";
import { TaskList } from "@/components/tasks/task-item";
import { loadItems } from "@/lib/calendar-data";
import { isStale } from "@/lib/calendar-links";
import { addDays, formatDate, friendlyDate, londonNow, maxDate } from "@/lib/dates";
import { loadGoals } from "@/lib/goals";
import { card } from "@/lib/styles";
import { createClient, must, requireUser } from "@/lib/supabase/server";
import { groupTasks, TASK_COLUMNS } from "@/lib/tasks";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl">Home</h1>
      <Suspense fallback={<Loading rows={6} />}>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  await requireUser();
  const supabase = await createClient();
  const { date: today, time } = londonNow();
  const minute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const [tasks, items, goals, links] = await Promise.all([
    must(supabase.from("tasks").select(TASK_COLUMNS).is("completed_at", null).lte("due_date", today)),
    loadItems(today, addDays(today, 7), { tasks: false }),
    loadGoals(today),
    must(supabase.from("calendar_links").select("last_attempt_at").eq("hidden", false)),
  ]);
  const { overdue, today: due } = groupTasks(tasks, today);
  const next = items.filter((i) => i.endDate > today || i.end === null || i.end > minute).slice(0, 5);

  return (
    <>
      <p className="mt-1 text-muted">{formatDate(today, { weekday: "long", day: "numeric", month: "long" })}</p>
      <div className="mt-6 grid items-start gap-8 md:grid-cols-2">
        <div className="space-y-8">
          {overdue.length > 0 && (
            <Section title="Overdue" href="/tasks?view=overdue">
              <TaskList tasks={overdue.slice(0, 5)} today={today} />
              {overdue.length > 5 && <p className="mt-2 text-sm text-muted">And {overdue.length - 5} more.</p>}
            </Section>
          )}
          <Section title="Today" href="/tasks">
            {due.length ? <TaskList tasks={due} today={today} /> : <Nothing>Nothing due today. Tap + to add a task.</Nothing>}
          </Section>
        </div>
        <div className="space-y-8">
          <Section title="Next up" href="/calendar">
            {next.length ? (
              <ul className={card}>
                {next.map((item) => {
                  const day = maxDate(item.startDate, today);
                  return (
                    <li key={item.key} className="border-b border-line last:border-0">
                      <Link href={`/calendar?view=week&date=${day}`} className="flex items-start gap-3 p-4">
                        <ItemDetails item={item} day={day} />
                        <span className="ml-auto shrink-0 text-sm text-muted">{friendlyDate(day, today)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Nothing>No events in the next week.</Nothing>
            )}
          </Section>
          <Section title="Savings" href="/money">
            {goals.length ? (
              <ul className={card}>
                {goals.slice(0, 3).map((goal) => (
                  <li key={goal.id} className="border-b border-line last:border-0">
                    <Link href={`/money/${goal.id}`} className="block p-5">
                      <span className="mb-1 block font-medium break-words">{goal.name}</span>
                      <GoalProgress goal={goal} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Nothing>No savings goals yet. Add one in Money.</Nothing>
            )}
          </Section>
        </div>
      </div>
      <RefreshLinks stale={links.some(isStale)} />
    </>
  );
}

function Section({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-xl">{title}</h2>
        <Link href={href} aria-label={`See all: ${title}`} className="inline-flex min-h-11 items-center text-sm font-medium text-muted underline-offset-4 hover:underline">
          See all
        </Link>
      </div>
      {children}
    </section>
  );
}

const Nothing = ({ children }: { children: React.ReactNode }) => <p className={`p-5 text-muted ${card}`}>{children}</p>;
