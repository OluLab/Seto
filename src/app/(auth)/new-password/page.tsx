import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { requireUser } from "@/lib/supabase/server";
import { setNewPassword } from "../actions";

export const metadata: Metadata = { title: "Choose a new password" };

async function Account() {
  return <span className="break-all text-ink">{(await requireUser()).email}</span>;
}

export default function NewPasswordPage() {
  return (
    <>
      <h1 className="mb-2 text-2xl">Choose a new password</h1>
      <p className="mb-6 text-muted">
        For{" "}
        <Suspense fallback="your account">
          <Account />
        </Suspense>
        . Your other devices will be logged out within an hour.
      </p>
      <AuthForm
        action={setNewPassword}
        submit="Save password"
        fields={[
          {
            name: "password",
            label: "New password",
            type: "password",
            autoComplete: "new-password",
            hint: "At least 8 characters.",
          },
          { name: "confirm", label: "Type it again", type: "password", autoComplete: "new-password" },
        ]}
      />
    </>
  );
}
