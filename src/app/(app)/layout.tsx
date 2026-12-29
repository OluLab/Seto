import { BottomNav, MobileHeader, Sidebar } from "@/components/nav";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { TaskEditorProvider, type EditorOptions } from "@/components/tasks/task-editor";
import { ToastProvider } from "@/components/toast";
import { createClient, must, requireUser } from "@/lib/supabase/server";

async function loadOptions(): Promise<EditorOptions> {
  await requireUser();
  const supabase = await createClient();
  const [categories, goals] = await Promise.all([
    must(supabase.from("categories").select("id, name").order("name")),
    must(supabase.from("goals").select("id, name").order("name")),
  ]);
  return { categories, goals };
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Not awaited: the page shows straight away, and the task form waits for this if needed.
  const options = loadOptions();
  options.catch(() => {}); // the form shows the error if you open it
  return (
    <ToastProvider>
      <TaskEditorProvider options={options}>
        <div className="md:flex">
          <Sidebar />
          <div className="min-w-0 flex-1">
            <MobileHeader />
            <main className="mx-auto max-w-5xl px-5 pt-5 pb-[calc(env(safe-area-inset-bottom)+10rem)] md:px-10 md:py-10 md:pb-28">{children}</main>
          </div>
          <BottomNav />
        </div>
      </TaskEditorProvider>
      <RefreshOnFocus />
    </ToastProvider>
  );
}
