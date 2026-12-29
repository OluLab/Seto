import type { Metadata } from "next";
import { Suspense } from "react";
import { logOut } from "@/app/(auth)/actions";
import { ThemePicker } from "@/components/theme-picker";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

async function Email() {
  const user = await requireUser();
  return <span className="break-all">{user.email}</span>;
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
    </>
  );
}
