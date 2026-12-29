import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl">Create an account</h1>
      <AuthForm
        action={signUp}
        submit="Create account"
        sent="We've sent a confirmation link to"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "username" },
          {
            name: "password",
            label: "Password",
            type: "password",
            autoComplete: "new-password",
            hint: "At least 8 characters.",
          },
        ]}
      />
      <p className="mt-4 py-2.5 text-muted">
        Already have one?{" "}
        <Link href="/login" className="py-2.5 underline underline-offset-4">
          Log in
        </Link>
      </p>
    </>
  );
}
