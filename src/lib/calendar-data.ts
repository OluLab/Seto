import { byTime, eventItems, externalItems, taskItems } from "./calendar";
import { addDays } from "./dates";
import { createClient, must } from "./supabase/server";
import { TASK_COLUMNS } from "./tasks";

/** Everything on the calendar between two dates, except hidden calendars. */
export async function loadItems(from: string, to: string, { tasks = true } = {}) {
  const supabase = await createClient();
  const [events, external, openTasks] = await Promise.all([
    // Repeating events can start long ago, so their dates are worked out afterwards.
    must(supabase.from("events").select("*").lt("starts_at", addDays(to, 1)).or(`repeat.neq.none,ends_at.gte.${from}`)),
    must(
      supabase
        .from("external_events")
        .select("*, calendar_links!inner(name, colour, hidden)")
        .eq("calendar_links.hidden", false)
        .lte("start_date", to)
        .gte("end_date", from)
        .order("start_date"),
    ),
    tasks ? must(supabase.from("tasks").select(TASK_COLUMNS).is("completed_at", null).lte("due_date", to)) : [],
  ]);
  return [...eventItems(events, from, to), ...externalItems(external), ...taskItems(openTasks, from, to)].sort(byTime);
}
