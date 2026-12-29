import type { Metadata } from "next";
import { Suspense } from "react";
import { logOut } from "@/app/(auth)/actions";
import { Loading } from "@/components/loading";
import { CalendarLinks } from "@/components/settings/calendar-links";
import { Categories } from "@/components/settings/categories";
import { FeedLink } from "@/components/settings/feed-link";
import { ThemePicker } from "@/components/theme-picker";
import { clock } from "@/lib/calendar";
import { feedOwner } from "@/lib/calendar-links";
import { decrypt } from "@/lib/crypto";
import { formatDate } from "@/lib/dates";
import { siteUrl } from "@/lib/env";
import { createClient, must, requireUser } from "@/lib/supabase/server";
import { toLondon } from "@/lib/zone";

export const metadata: Metadata = { title: "Settings" };

async function Email() {
  const user = await requireUser();
  return <span className="break-all">{user.email}</span>;
}

async function CategoryList() {
  await requireUser();
  const supabase = await createClient();
  return <Categories categories={await must(supabase.from("categories").select("id, name, colour").order("name"))} />;
}

function updated(at: string | null) {
  if (!at) return "Not updated yet";
  const { date, minutes } = toLondon(at);
  return `Updated ${formatDate(date, { day: "numeric", month: "short" })} at ${clock(minutes)}`;
}

async function Calendars() {
  await requireUser();
  const supabase = await createClient();
  // The encrypted link is left out, so it never reaches the browser.
  const links = await must(supabase.from("calendar_links").select("id, name, colour, hidden, last_error, last_success_at").order("created_at"));
  return <CalendarLinks links={links.map(({ last_success_at, ...link }) => ({ ...link, updated: updated(last_success_at) }))} />;
}

async function Feed() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase.from("feed_tokens").select("token_encrypted").maybeSingle();
  let url: string | null = null;
  try {
    if (data) url = `${siteUrl()}/feed/${decrypt(data.token_encrypted, feedOwner(user.id))}.ics`;
  } catch {
    // The encryption key was changed or is missing. Creating a new link fixes it.
  }
  return <FeedLink url={url} />;
}

export default function SettingsPage() {
  return (
    <>
      <h1 className="text-3xl">Settings</h1>
      <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-surface">
        <section className="p-5">
          <ThemePicker />
        </section>
        <section className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="font-sans text-base font-medium tracking-normal">Account</h2>
            <p className="mt-1 text-muted">
              <Suspense fallback="Loading…">
                <Email />
              </Suspense>
            </p>
          </div>
          <form action={logOut}>
            <button className="min-h-11 rounded-xl border border-line px-5 font-medium hover:bg-tint">
              Log out
            </button>
          </form>
        </section>
      </div>
      <section className="mt-8">
        <h2 className="text-xl">Task categories</h2>
        <Suspense fallback={<Loading rows={1} />}>
          <CategoryList />
        </Suspense>
      </section>
      <section id="calendars" className="mt-8 scroll-mt-6">
        <h2 className="text-xl">Linked calendars</h2>
        <Suspense fallback={<Loading rows={1} />}>
          <Calendars />
        </Suspense>
      </section>
      <section className="mt-8">
        <h2 className="text-xl">Seto in other calendars</h2>
        <Suspense fallback={<Loading rows={1} />}>
          <Feed />
        </Suspense>
      </section>
    </>
  );
}
