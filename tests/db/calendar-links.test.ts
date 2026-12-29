import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import { linkOwner, refreshLink } from "@/lib/calendar-links";
import { encrypt } from "@/lib/crypto";
import type { Database } from "@/lib/database.types";
import { addDays, londonNow } from "@/lib/dates";
import { fetchCalendar, LinkError } from "@/lib/safe-fetch";
import { localSupabase } from "../local-supabase";

// Everything here is real except the internet. Fetching has its own tests.
vi.mock("@/lib/safe-fetch", async (original) => ({ ...(await original<typeof import("@/lib/safe-fetch")>()), fetchCalendar: vi.fn() }));

it("a linked calendar is decrypted, fetched, read and saved, and a failure keeps the old events", async () => {
  vi.stubEnv("CALENDAR_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
  const local = localSupabase();
  const admin = createClient(local.url, local.secret, { auth: { persistSession: false } });
  const login = { email: `db-${randomUUID()}@example.com`, password: "a-long-password" };
  const { data } = await admin.auth.admin.createUser({ ...login, email_confirm: true });
  const user = data.user!.id;
  const client = createClient<Database>(local.url, local.key, { auth: { persistSession: false } });
  await client.auth.signInWithPassword(login);

  const url = "https://calendar.example/secret.ics";
  const { data: link } = await client.from("calendar_links").insert({ name: "Uni", colour: "sky", url_encrypted: encrypt(url, linkOwner(user)) }).select().single();
  const day = addDays(londonNow().date, 1).replaceAll("-", "");
  vi.mocked(fetchCalendar).mockResolvedValue(
    ["BEGIN:VCALENDAR", "BEGIN:VEVENT", "UID:1", `DTSTART;TZID=Europe/London:${day}T090000`, "DURATION:PT1H", "RRULE:FREQ=DAILY;COUNT=3", `SUMMARY:${"🎉".repeat(200)}`, "END:VEVENT",
      "BEGIN:VEVENT", "UID:2", `DTSTART;VALUE=DATE:${day}`, "SUMMARY:All day", "END:VEVENT", "END:VCALENDAR"].join("\r\n"),
  );
  const state = async () => ({
    events: (await client.from("external_events").select("title").order("title")).data!.length,
    link: (await client.from("calendar_links").select("last_error, last_success_at").single()).data!,
  });

  await refreshLink(client, user, link!.id);
  expect(fetchCalendar).toHaveBeenCalledWith(url);
  await refreshLink(client, user, link!.id); // twice, to show it replaces rather than adds
  const good = await state();
  expect(good).toMatchObject({ events: 4, link: { last_error: null, last_success_at: expect.any(String) } });

  vi.mocked(fetchCalendar).mockRejectedValue(new LinkError("That calendar isn't available."));
  await refreshLink(client, user, link!.id);
  expect(await state()).toEqual({ events: 4, link: { last_error: "That calendar isn't available.", last_success_at: good.link.last_success_at } });
});
