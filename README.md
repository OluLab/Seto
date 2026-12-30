# Seto

A personal planner for tasks, a calendar and savings goals. One account, on laptop and iPhone.

**Live app:** https://seto-mauve.vercel.app (on iPhone, open it in Safari, then Share > Add to Home Screen).
Every push to `main` updates it automatically.

Built with Next.js, TypeScript, Tailwind and Supabase, and deployed on Vercel.

- **Tasks:** due dates, priorities, categories and repeats, with Today, Upcoming, Overdue and Completed.
- **Calendar:** month and week on a laptop, agenda on a phone. Reads Google, Apple and Outlook
  calendars, and shares a private feed back to them.
- **Money:** savings goals with a log, how much to put away, and tasks that log deposits.

## Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com). Pick the London region.
2. Under **Authentication > URL Configuration**, set **Site URL** to your Vercel address, and add
   `https://YOUR-APP.vercel.app/**` and `http://localhost:3000/**` as **Redirect URLs**.
3. Leave **Confirm email** switched on, and set the minimum password length to 8.
4. Sign up to Seto with the same email as your Supabase account. The free email service only sends
   to project members, about 2 an hour.
5. Open **SQL Editor**, paste in everything from
   `supabase/migrations/20261230000000_planner.sql`, and run it once. This makes the tables.
   If a later version adds another file to that folder, run just the new one.
6. Once your account exists, turn off **Allow new users to sign up**. The address is public.

## Run it on your laptop

You need Node 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000. This uses your real Supabase project.

## Deploy

1. On [vercel.com](https://vercel.com), choose **Add New > Project** and import this repo.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and
   `CALENDAR_ENCRYPTION_KEY`. `.env.example` explains each one.
3. Deploy, then put the address Vercel gives you into Supabase (step 2 above).

Every push to `main` deploys again. After changing a variable, redeploy for it to take effect.

**iPhone:** open the address in Safari, then Share > Add to Home Screen. Log in again inside the app,
because iOS gives it separate storage from Safari.

## Tests

| Command | Checks |
|---|---|
| `npm run lint` and `npm run typecheck` | Code style and types |
| `npm test` | Logic |
| `npm run test:db` | Database rules, including that one user can't reach another's data |
| `npm run test:e2e` | The real app in a browser, at phone and laptop size |

The last two need Docker and `npm run db:start`. Browser tests also need
`npx playwright install chromium`. They only ever use that local Supabase, never your real account. GitHub Actions runs everything on each push.

## How it fits together

- `src/proxy.ts` runs before each page, refreshes the session and sends guests to login.
- `src/lib/supabase/server.ts` has `requireUser()`, which every private page and action calls too.
- `src/app/(auth)` holds the account screens; `src/app/(app)` holds everything behind login.
- `src/actions` holds every save. Each one checks who you are and what was sent.
- `src/lib` holds the logic: `recurrence.ts` (repeats), `savings.ts`, `ics/` (calendar files) and
  `safe-fetch.ts` (opens pasted links without letting them reach private addresses).
- `supabase/migrations` is the database. After changing it, run `npm run db:types`.
- `src/brand/app-icon.svg` is the source for every icon. `npm run icons` exports them.

No Supabase admin key is used anywhere, because it would skip Row Level Security.

## Good to know

- Times are UK time everywhere. A 9am event stays at 9am when the clocks change.
- Money is stored in whole pence. Seto only records it; there's no bank connection.
- Linked calendars refresh when you open Home or Calendar, at most once an hour, or from Settings.
  Seto keeps three months back and eighteen ahead.
- Google can take a day to pick up changes from Seto's feed. That's Google's schedule.
- Editing a repeating event changes the whole series. You can delete single dates.
