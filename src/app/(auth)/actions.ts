"use server";

import { redirect } from "next/navigation";
import type { z } from "zod";
import {
  authMessage,
  emailSchema,
  loginSchema,
  newPasswordSchema,
  signUpSchema,
} from "@/lib/auth-validation";
import { siteUrl } from "@/lib/env";
import { createClient, createEmailLinkClient, requireUser } from "@/lib/supabase/server";

export type FormState = {
  error?: string;
  fields?: Record<string, string[] | undefined>;
  sentTo?: string;
  email?: string;
};

function check<T extends z.ZodType>(schema: T, form: FormData) {
  const result = schema.safeParse(Object.fromEntries(form));
  if (result.success) return { data: result.data };
  const email = form.get("email");
  return {
    state: {
      fields: result.error.flatten().fieldErrors as FormState["fields"],
      email: typeof email === "string" ? email : undefined,
    },
  };
}

export async function logIn(_: FormState, form: FormData): Promise<FormState> {
  const { data, state } = check(loginSchema, form);
  if (!data) return state;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(data);
  if (error) return { error: authMessage(error.code), email: data.email };
  redirect("/");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const { data, state } = check(signUpSchema, form);
  if (!data) return state;
  const { error } = await createEmailLinkClient().auth.signUp({
    ...data,
    options: { emailRedirectTo: `${siteUrl()}/auth/confirm` },
  });
  if (error) return { error: authMessage(error.code), email: data.email };
  return { sentTo: data.email };
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const { data, state } = check(emailSchema, form);
  if (!data) return state;
  const { error } = await createEmailLinkClient().auth.resetPasswordForEmail(data.email, {
    redirectTo: `${siteUrl()}/auth/confirm`,
  });
  if (error) return { error: authMessage(error.code), email: data.email };
  return { sentTo: data.email };
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  await requireUser();
  const { data, state } = check(newPasswordSchema, form);
  if (!data) return state;
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: data.password });
  if (error) return { error: authMessage(error.code) };
  // If someone else had your old password, this kicks them out. Their current token
  // still works until it expires, at most an hour later, but it can't be renewed.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/");
}

export async function logOut() {
  const supabase = await createClient();
  // "local" means this device only. The default would log out your phone as well.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
