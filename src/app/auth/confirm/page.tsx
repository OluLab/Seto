import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { ConfirmLink } from "./confirm-link";

export const metadata: Metadata = { title: "Checking your link" };

export default function ConfirmPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <div className="mb-10">
        <Logo large />
      </div>
      <ConfirmLink />
    </main>
  );
}
