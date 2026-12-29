"use server";

import { revalidatePath } from "next/cache";
import { explain, feedOwner, linkOwner, readLink } from "@/lib/calendar-links";
import { encrypt, hashToken, newToken } from "@/lib/crypto";
import { addDays, diffDays, isDate } from "@/lib/dates";
import { fail, validate, type Result } from "@/lib/result";
import { checkLink } from "@/lib/safe-fetch";
import { createClient, requireUser } from "@/lib/supabase/server";
import { eventSchema, id as idSchema, linkSchema, newLinkSchema, type EventInput } from "@/lib/validation";

const refresh = () => revalidatePath("/", "layout");
const MAX_LINKS = 20;

export async function saveEvent(input: EventInput, id?: string): Promise<Result> {
  await requireUser();
  const { data, failure } = validate(eventSchema, input);
  if (!data) return failure;
  if (id && !idSchema.safeParse(id).success) return fail();
  const supabase = await createClient();

  let skipped: string[] = [];
  if (id) {
    const { data: current } = await supabase.from("events").select("starts_at, repeat, skipped_dates").eq("id", id).maybeSingle();
    if (!current) return fail("That event has been deleted.");
    // Moving a series moves its deleted dates too, so they don't come back.
    const moved = diffDays(current.starts_at.slice(0, 10), data.startDate);
    if (current.repeat === data.repeat) skipped = current.skipped_dates.map((date) => addDays(date, moved));
  }
  const row = {
    title: data.title,
    notes: data.notes,
    location: data.location,
    all_day: data.allDay,
    starts_at: `${data.startDate}T${data.allDay ? "00:00" : data.startTime}`,
    ends_at: `${data.endDate}T${data.allDay ? "00:00" : data.endTime}`,
    repeat: data.repeat,
    repeat_until: data.repeat === "none" ? null : data.repeatUntil,
    skipped_dates: skipped,
  };
  const { error } = id ? await supabase.from("events").update(row).eq("id", id) : await supabase.from("events").insert(row);
  if (error) return fail();
  refresh();
  return { ok: true };
}

/** Deletes one date from a repeating event, or the whole thing when there's no date. */
export async function deleteEvent(id: string, date?: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success || (date !== undefined && !isDate(date))) return fail();
  const supabase = await createClient();
  if (date) {
    const { data } = await supabase.from("events").select("skipped_dates").eq("id", id).maybeSingle();
    if (!data) return fail("That event has been deleted.");
    const { error } = await supabase.from("events").update({ skipped_dates: [...new Set([...data.skipped_dates, date])] }).eq("id", id);
    if (error) return fail();
  } else {
    const { error } = await supabase.from("events").delete().eq("id", id);
    if (error) return fail();
  }
  refresh();
  return { ok: true };
}

export async function addLink(input: { name: string; colour: string; url: string }): Promise<Result> {
  const user = await requireUser();
  const { data, failure } = validate(newLinkSchema, input);
  if (!data) return failure;
  const supabase = await createClient();
  const { count } = await supabase.from("calendar_links").select("id", { count: "exact", head: true });
  if ((count ?? 0) >= MAX_LINKS) return fail(`You can link up to ${MAX_LINKS} calendars.`);

  let encrypted: string;
  let events;
  try {
    encrypted = encrypt(checkLink(data.url).href, linkOwner(user.id));
    events = await readLink(data.url);
  } catch (error) {
    return fail(explain(error));
  }
  const { data: link, error } = await supabase
    .from("calendar_links")
    .insert({ name: data.name, colour: data.colour, url_encrypted: encrypted })
    .select("id")
    .single();
  if (error) return fail();
  const saved = await supabase.rpc("replace_external_events", { p_link: link.id, p_events: events });
  if (saved.error) {
    await supabase.from("calendar_links").delete().eq("id", link.id);
    return fail();
  }
  refresh();
  return { ok: true };
}

export async function updateLink(id: string, input: { name: string; colour: string; hidden: boolean }): Promise<Result> {
  await requireUser();
  const { data, failure } = validate(linkSchema, input);
  if (!data) return failure;
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).from("calendar_links").update(data).eq("id", id);
  if (error) return fail();
  refresh();
  return { ok: true };
}

export async function removeLink(id: string): Promise<Result> {
  await requireUser();
  if (!idSchema.safeParse(id).success) return fail();
  const { error } = await (await createClient()).from("calendar_links").delete().eq("id", id);
  if (error) return fail();
  refresh();
  return { ok: true };
}

/** Makes a new private feed link. Any old one stops working at once. */
export async function resetFeed(): Promise<Result> {
  const user = await requireUser();
  const token = newToken();
  let encrypted: string;
  try {
    encrypted = encrypt(token, feedOwner(user.id));
  } catch (error) {
    return fail(explain(error));
  }
  const { error } = await (await createClient())
    .from("feed_tokens")
    .upsert({ user_id: user.id, token_hash: hashToken(token), token_encrypted: encrypted, created_at: new Date().toISOString() });
  if (error) return fail();
  refresh();
  return { ok: true };
}
