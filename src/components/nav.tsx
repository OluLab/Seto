"use client";

import { CalendarDays, CircleCheck, House, PiggyBank, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";

const ITEMS = [
  { href: "/", label: "Home", icon: House },
  { href: "/tasks", label: "Tasks", icon: CircleCheck },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/money", label: "Money", icon: PiggyBank },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
}

export function Sidebar() {
  const isActive = useIsActive();
  const row = (href: string) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors ${
      isActive(href) ? "bg-tint text-ink" : "text-muted hover:bg-tint/60 hover:text-ink"
    }`;
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface p-4 md:flex">
      <Link href="/" aria-label="Seto home" className="mb-8 self-start rounded-lg px-3 pt-3">
        <Logo />
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} className={row(href)}>
            <Icon size={20} aria-hidden="true" />
            {label}
          </Link>
        ))}
        <Link
          href="/settings"
          aria-current={isActive("/settings") ? "page" : undefined}
          className={`mt-auto ${row("/settings")}`}
        >
          <Settings size={20} aria-hidden="true" />
          Settings
        </Link>
      </nav>
    </aside>
  );
}

export function MobileHeader() {
  return (
    <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:hidden">
      <Link href="/" aria-label="Seto home" className="rounded-lg py-2">
        <Logo />
      </Link>
      <Link href="/settings" aria-label="Settings" className="-mr-2.5 grid size-11 place-items-center rounded-full text-muted">
        <Settings size={22} aria-hidden="true" />
      </Link>
    </header>
  );
}

export function BottomNav() {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${
                active ? "text-ink" : "text-muted"
              }`}
            >
              <span className={`grid h-7 w-14 place-items-center rounded-full ${active ? "bg-amber text-[#1d1b4f]" : ""}`}>
                <Icon size={20} aria-hidden="true" />
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
