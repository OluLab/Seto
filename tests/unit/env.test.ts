import { expect, it } from "vitest";
import { siteUrl } from "@/lib/env";

it("picks the address for email links", () => {
  expect(siteUrl({})).toBe("http://localhost:3000");
  expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "seto.vercel.app" })).toBe("https://seto.vercel.app");
  expect(siteUrl({ SITE_URL: "https://me.dev/", VERCEL_PROJECT_PRODUCTION_URL: "x" })).toBe("https://me.dev");
});
