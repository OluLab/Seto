import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { logIn } from "../actions";

export const metadata: Metadata = { title: "Log in" };

async function ConfirmedNote({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  if ((await searchParams).confirmed !== "1") return null;
  return (
    <p role="status" className="mb-6 rounded-xl bg-tint px-4 py-3">
      Email confirmed. You can log in now.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="mb-6 text-2xl">Log in</h1>
      <Suspense fallback={null}>
        <ConfirmedNote searchParams={searchParams} />
      </Suspense>
      <AuthForm
        action={logIn}
        submit="Log in"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "username" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
      />
      <div className="mt-4 flex flex-wrap justify-between gap-x-6 text-muted">
        <Link href="/forgot-password" className="py-2.5 underline underline-offset-4">
          Forgot password?
        </Link>
        <Link href="/signup" className="py-2.5 underline underline-offset-4">
          Create an account
        </Link>
      </div>
    </>
  );
}
