import type { Metadata } from "next";
import { Suspense } from "react";
import { logOut } from "@/app/(auth)/actions";
import { Loading } from "@/components/loading";
import { Categories } from "@/components/settings/categories";
import { ThemePicker } from "@/components/theme-picker";
import { createClient, must, requireUser } from "@/lib/supabase/server";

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
    </>
  );
}
