import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { decrypt, MissingKey } from "./crypto";
import { addMonths, londonNow } from "./dates";
import { CalendarError, parseCalendar } from "./ics/parse";
import { fetchCalendar, LinkError } from "./safe-fetch";

export const linkOwner = (userId: string) => `${userId}:calendar-link`;
export const feedOwner = (userId: string) => `${userId}:feed`;

const HOUR = 3_600_000;
export const isStale = (link: { last_attempt_at: string | null }) =>
  !link.last_attempt_at || Date.now() - Date.parse(link.last_attempt_at) > HOUR;

/** Three months back to eighteen ahead. Repeats can go on forever, so there has to be an end. */
export async function readLink(url: string) {
  const today = londonNow().date;
  return parseCalendar(await fetchCalendar(url), addMonths(today, -3), addMonths(today, 18));
}

/** A sentence for the screen. Never includes the link or raw error text. */
export function explain(error: unknown) {
  if (error instanceof LinkError || error instanceof CalendarError) return error.message;
  if (error instanceof MissingKey) return "This isn't set up on the server yet. Add CALENDAR_ENCRYPTION_KEY (see the README).";
  return "Seto couldn't read that calendar. Try again later.";
}

/** Fetches a saved link again. If that fails, the events you already have stay. */
export async function refreshLink(supabase: SupabaseClient<Database>, userId: string, id: string) {
  const { data: link } = await supabase.from("calendar_links").select("url_encrypted").eq("id", id).maybeSingle();
  if (!link) return;
  try {
    const events = await readLink(decrypt(link.url_encrypted, linkOwner(userId)));
    const { error } = await supabase.rpc("replace_external_events", { p_link: id, p_events: events });
    if (error) throw new Error("save failed");
  } catch (error) {
    await supabase
      .from("calendar_links")
      .update({ last_attempt_at: new Date().toISOString(), last_error: explain(error) })
      .eq("id", id);
  }
}
