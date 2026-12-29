import { isStale, refreshLink } from "@/lib/calendar-links";
import { createClient, requireUser } from "@/lib/supabase/server";
import { id as idSchema } from "@/lib/validation";

/**
 * Refreshes linked calendars. This is a plain request, not a server action, because
 * those run one at a time and a slow calendar would hold up ticking a task.
 */
export async function POST(request: Request) {
  const user = await requireUser();
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const supabase = await createClient();
  const { data: links } = await supabase.from("calendar_links").select("id, last_attempt_at, hidden");
  const only = idSchema.safeParse(body?.id);
  const wanted = (links ?? []).filter((link) => (only.success ? link.id === only.data : !link.hidden && isStale(link)));
  await Promise.all(wanted.map((link) => refreshLink(supabase, user.id, link.id)));
  return Response.json({ refreshed: wanted.length });
}
