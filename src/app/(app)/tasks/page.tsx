import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { Loading } from "@/components/loading";
import { CompletedItem } from "@/components/tasks/completed-item";
import { TaskList } from "@/components/tasks/task-item";
import { friendlyDate, londonNow, startOfWeek } from "@/lib/dates";
import { chip } from "@/lib/styles";
import { createClient, must, requireUser } from "@/lib/supabase/server";
import { groupTasks, TASK_COLUMNS, type TaskRow } from "@/lib/tasks";
import { toLondon, wallToMs } from "@/lib/zone";

export const metadata: Metadata = { title: "Tasks" };

const VIEWS = ["today", "upcoming", "overdue", "completed"] as const;
type View = (typeof VIEWS)[number];

export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <>
      <h1 className="text-3xl">Tasks</h1>
      <Suspense fallback={<Loading />}>
        <Tasks searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Tasks({ searchParams }: Pick<PageProps<"/tasks">, "searchParams">) {
  await requireUser();
  const requested = (await searchParams).view;
  const view: View = VIEWS.find((v) => v === requested) ?? "today";
  const supabase = await createClient();
  const today = londonNow().date;
  const monday = new Date(wallToMs(`${startOfWeek(today)}T00:00:00`)).toISOString();

  const [open, week] = await Promise.all([
    must(supabase.from("tasks").select(TASK_COLUMNS).is("completed_at", null)),
    supabase.from("task_completions").select("id", { count: "exact", head: true }).gte("completed_at", monday),
  ]);
  const groups = groupTasks(open, today);
  const counts = { today: groups.today.length, upcoming: groups.upcoming.length + groups.undated.length, overdue: groups.overdue.length, completed: 0 };

  return (
    <>
      <p className="mt-1 text-muted">{week.count ?? 0} done this week</p>
      <nav aria-label="Task views" className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
        {VIEWS.map((v) => (
          <Link key={v} href={v === "today" ? "/tasks" : `/tasks?view=${v}`} aria-current={v === view ? "page" : undefined} className={`${chip(v === view)} shrink-0 capitalize`}>
            {v}
            {counts[v] > 0 && <span className="opacity-75">{counts[v]}</span>}
          </Link>
        ))}
      </nav>
      <div className="mt-5">
        {view === "today" &&
          (groups.today.length ? (
            <TaskList tasks={groups.today} today={today} />
          ) : (
            <EmptyState icon={CircleCheck} title="Nothing due today">
              Tap + to add a task{groups.overdue.length > 0 && ", or catch up on what's overdue"}.
            </EmptyState>
          ))}
        {view === "overdue" &&
          (groups.overdue.length ? (
            <TaskList tasks={groups.overdue} today={today} />
          ) : (
            <EmptyState icon={CircleCheck} title="Nothing overdue">You&apos;re all caught up.</EmptyState>
          ))}
        {view === "upcoming" && <Upcoming dated={groups.upcoming} undated={groups.undated} today={today} />}
        {view === "completed" && <Completed today={today} />}
      </div>
    </>
  );
}

function Upcoming({ dated, undated, today }: { dated: TaskRow[]; undated: TaskRow[]; today: string }) {
  const days = Object.entries(Object.groupBy(dated, (t) => t.due_date!)) as [string, TaskRow[]][];
  if (!days.length && !undated.length) {
    return <EmptyState icon={CircleCheck} title="Nothing coming up">Tasks for later, and ones without a date, show here.</EmptyState>;
  }
  return (
    <div className="space-y-6">
      {days.map(([date, tasks]) => (
        <section key={date}>
          <h2 className="mb-2 text-lg">{friendlyDate(date, today)}</h2>
          <TaskList tasks={tasks} today={today} />
        </section>
      ))}
      {undated.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg">No date</h2>
          <TaskList tasks={undated} today={today} />
        </section>
      )}
    </div>
  );
}

async function Completed({ today }: { today: string }) {
  const supabase = await createClient();
  const rows = await must(
    supabase
      .from("task_completions")
      .select("id, title, completed_at, goal_transactions(amount_pence, goals(name))")
      .order("completed_at", { ascending: false })
      .limit(100),
  );
  if (!rows.length) return <EmptyState icon={CircleCheck} title="Nothing done yet">Tasks you tick off show here, so you can look back or undo.</EmptyState>;
  const items = rows.map((row) => {
    const at = toLondon(row.completed_at);
    const saved = Array.isArray(row.goal_transactions) ? row.goal_transactions[0] : row.goal_transactions;
    return {
      id: row.id,
      title: row.title,
      date: at.date,
      time: `${String(Math.floor(at.minutes / 60)).padStart(2, "0")}:${String(at.minutes % 60).padStart(2, "0")}`,
      deposit: saved ? { pence: saved.amount_pence, goal: saved.goals?.name ?? "a goal" } : null,
    };
  });
  return (
    <div className="space-y-6">
      {Object.entries(Object.groupBy(items, (i) => i.date)).map(([date, list]) => (
        <section key={date}>
          <h2 className="mb-2 text-lg">{friendlyDate(date, today)}</h2>
          <ul className="rounded-2xl border border-line bg-surface">
            {list!.map(({ id, title, time, deposit }) => (
              <CompletedItem key={id} id={id} title={title} time={time} deposit={deposit} />
            ))}
          </ul>
        </section>
      ))}
      {rows.length === 100 && <p className="text-sm text-muted">Showing your latest 100.</p>}
    </div>
  );
}
