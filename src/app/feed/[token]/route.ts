import { buildCalendar, type FeedItems } from "@/lib/ics/build";
import { createAnonClient } from "@/lib/supabase/server";

/** Your private calendar link. Calendar apps can't log in, so the secret in the address is the key. */
export async function GET(_request: Request, { params }: RouteContext<"/feed/[token]">) {
  const token = (await params).token.replace(/\.ics$/, "");
  const { data, error } = await createAnonClient().rpc("feed_items", { p_token: token });
  // A problem on our side must not look like "gone", or apps would drop the calendar.
  if (error) return new Response("Try again later.", { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(buildCalendar(data as unknown as FeedItems, Date.now()), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="seto.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
