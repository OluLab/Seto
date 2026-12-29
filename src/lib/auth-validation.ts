import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters.")
  // bcrypt ignores anything past 72 bytes, so a longer password would mislead you.
  .refine((p) => new TextEncoder().encode(p).length <= 72, "That's too long. Keep it under 72 characters.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export const signUpSchema = z.object({ email, password: newPassword });
export const emailSchema = z.object({ email });
export const newPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "The passwords don't match.",
    path: ["confirm"],
  });

const MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match.",
  email_not_confirmed: "Confirm your email first. Check your inbox for the link.",
  over_email_send_rate_limit: "Too many emails sent. Wait an hour and try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  signup_disabled: "Sign-ups are closed.",
  weak_password: "That password is too easy to guess. Try a longer one.",
  same_password: "That's already your password. Choose a new one.",
  email_address_not_authorized:
    "Seto can't email that address yet. Use the email on your Supabase account.",
};

export function authMessage(code: string | undefined) {
  return (code && MESSAGES[code]) || "Something went wrong. Try again in a moment.";
}

export type EmailLink =
  | { kind: "recovery"; accessToken: string; refreshToken: string }
  | { kind: "confirmed" }
  | { kind: "invalid" };

/** Reads the part after # in an email link. Browsers never send it to a server. */
export function parseEmailLink(hash: string): EmailLink {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.has("error") || !accessToken || !refreshToken) return { kind: "invalid" };
  if (params.get("type") === "recovery") return { kind: "recovery", accessToken, refreshToken };
  return { kind: "confirmed" };
}
