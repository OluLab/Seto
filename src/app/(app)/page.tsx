import { House } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl">Home</h1>
      <EmptyState icon={House} title="Your day will show up here">
        Today&apos;s tasks, your next events and your savings, all in one place.
      </EmptyState>
    </>
  );
}
