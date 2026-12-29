import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { decrypt, encrypt, MissingKey } from "@/lib/crypto";

beforeEach(() => vi.stubEnv("CALENDAR_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64")));
afterEach(() => vi.unstubAllEnvs());

it("round trips, and never looks the same twice", () => {
  const [a, b] = [encrypt("https://x/secret", "me"), encrypt("https://x/secret", "me")];
  expect(a).not.toBe(b);
  expect(a).not.toContain("secret");
  expect(decrypt(a, "me")).toBe("https://x/secret");
});
it("refuses another user's value, tampering and a different key", () => {
  const value = encrypt("https://x/secret", "me");
  expect(() => decrypt(value, "someone else")).toThrow();
  const [v, iv, tag, data] = value.split(".");
  expect(() => decrypt([v, iv, tag, `${data[0] === "A" ? "B" : "A"}${data.slice(1)}`].join("."), "me")).toThrow();
  vi.stubEnv("CALENDAR_ENCRYPTION_KEY", Buffer.alloc(32, 8).toString("base64"));
  expect(() => decrypt(value, "me")).toThrow();
});
it("needs a proper key", () => {
  vi.stubEnv("CALENDAR_ENCRYPTION_KEY", "short");
  expect(() => encrypt("x", "me")).toThrow(MissingKey);
});
