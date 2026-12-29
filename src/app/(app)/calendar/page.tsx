import { CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <>
      <h1 className="text-3xl">Calendar</h1>
      <EmptyState icon={CalendarDays} title="Your calendar is on its way">
        Events, tasks and your other calendars will sit together here.
      </EmptyState>
    </>
  );
}
