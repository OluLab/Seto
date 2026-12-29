import { PiggyBank } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Money" };

export default function MoneyPage() {
  return (
    <>
      <h1 className="text-3xl">Money</h1>
      <EmptyState icon={PiggyBank} title="Savings goals are on their way">
        You&apos;ll set a target here and see how much to put away.
      </EmptyState>
    </>
  );
}
