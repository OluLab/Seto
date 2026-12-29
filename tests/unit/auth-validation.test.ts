import { describe, expect, it } from "vitest";
import {
  authMessage,
  loginSchema,
  newPasswordSchema,
  parseEmailLink,
  signUpSchema,
} from "@/lib/auth-validation";

describe("forms", () => {
  it("tidies the email", () => {
    const result = loginSchema.parse({ email: "  Me@Example.COM ", password: "x" });
    expect(result.email).toBe("me@example.com");
  });
  it("rejects short passwords and ones bcrypt would cut off", () => {
    const ok = (password: string) => signUpSchema.safeParse({ email: "a@b.co", password }).success;
    expect(ok("1234567")).toBe(false);
    expect(ok("12345678")).toBe(true);
    expect(ok("a".repeat(72))).toBe(true);
    expect(ok("é".repeat(37))).toBe(false); // 74 bytes
  });
  it("needs both new passwords to match", () => {
    expect(newPasswordSchema.safeParse({ password: "longenough", confirm: "different" }).success).toBe(false);
  });
  it("never shows a raw error code", () => {
    expect(authMessage("some_new_code")).toMatch(/Something went wrong/);
  });
});

describe("email links", () => {
  it("only signs you in for a password reset", () => {
    const tokens = "access_token=a&refresh_token=r";
    expect(parseEmailLink(`#${tokens}&type=recovery`)).toEqual({
      kind: "recovery",
      accessToken: "a",
      refreshToken: "r",
    });
    expect(parseEmailLink(`#${tokens}&type=signup`)).toEqual({ kind: "confirmed" });
  });
  it("rejects expired, partial and empty links", () => {
    expect(parseEmailLink("#error=access_denied&error_code=otp_expired").kind).toBe("invalid");
    expect(parseEmailLink("#access_token=a&type=recovery").kind).toBe("invalid");
    expect(parseEmailLink("").kind).toBe("invalid");
  });
});
