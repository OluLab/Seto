import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <EmptyState icon={SearchX} title="Not found">
      This may have been deleted, perhaps on another device. <Link href="/" className="underline underline-offset-4">Go home</Link>
    </EmptyState>
  );
}
