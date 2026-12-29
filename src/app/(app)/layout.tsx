import { BottomNav, MobileHeader, Sidebar } from "@/components/nav";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="md:flex">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <MobileHeader />
        <main className="mx-auto max-w-5xl px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:px-10 md:py-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
