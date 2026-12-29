import { execFileSync } from "node:child_process";

/** Addresses and keys of the local Supabase started by `npm run db:start`. */
export function localSupabase() {
  const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const status = JSON.parse(out.slice(out.indexOf("{")));
  return { url: status.API_URL as string, key: status.PUBLISHABLE_KEY as string, secret: status.SECRET_KEY as string };
}
