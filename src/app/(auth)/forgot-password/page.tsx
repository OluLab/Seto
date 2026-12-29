import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { requestReset } from "../actions";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-2 text-2xl">Reset your password</h1>
      <p className="mb-6 text-muted">We&apos;ll email you a link to choose a new one.</p>
      <AuthForm
        action={requestReset}
        submit="Send link"
        sent="If there's an account for it, we've sent a reset link to"
        fields={[{ name: "email", label: "Email", type: "email", autoComplete: "username" }]}
      />
      <Link href="/login" className="mt-4 self-start py-2.5 text-muted underline underline-offset-4">
        Back to log in
      </Link>
    </>
  );
}
