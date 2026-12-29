import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <>
      <h1 className="text-3xl">Tasks</h1>
      <EmptyState icon={CircleCheck} title="Tasks come next">
        This is where you&apos;ll add tasks and tick them off.
      </EmptyState>
    </>
  );
}
