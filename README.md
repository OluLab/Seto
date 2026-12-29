# Seto

A personal planner for tasks, a calendar and savings goals. One account, on laptop and iPhone.

Built with Next.js, TypeScript, Tailwind and Supabase, and deployed on Vercel.

**Status:** phase 1 of 5. Accounts, navigation, themes and iPhone install work. Tasks are next.

## Set up Supabase

1. Create a free project at [supabase.com](https://supabase.com). Pick the London region.
2. Under **Authentication > URL Configuration**, set **Site URL** to your Vercel address, and add
   `https://YOUR-APP.vercel.app/**` and `http://localhost:3000/**` as **Redirect URLs**.
3. Leave **Confirm email** switched on, and set the minimum password length to 8.
4. Sign up to Seto with the same email as your Supabase account. The free email service only sends
   to project members, about 2 an hour.
5. Once your account exists, turn off **Allow new users to sign up**. The address is public.

## Run it on your laptop

You need Node 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev
```

Open http://localhost:3000. This uses your real Supabase project.

## Deploy

1. On [vercel.com](https://vercel.com), choose **Add New > Project** and import this repo.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Deploy, then put the address Vercel gives you into Supabase (step 2 above).

Every push to `main` deploys again. After changing a `NEXT_PUBLIC_` value, redeploy: they are built
into the browser code.

**iPhone:** open the address in Safari, then Share > Add to Home Screen. Log in again inside the app,
because iOS gives it separate storage from Safari.

## Tests

| Command | Checks |
|---|---|
| `npm run lint` and `npm run typecheck` | Code style and types |
| `npm test` | Logic |
| `npm run test:e2e` | The real app in a browser, at phone and laptop size |

Browser tests need Docker, `npx playwright install chromium`, and `npm run db:start`. They only ever
use that local Supabase, never your real account. GitHub Actions runs everything on each push.

## How it fits together

- `src/proxy.ts` runs before each page, refreshes the session and sends guests to login.
- `src/lib/supabase/server.ts` has `requireUser()`, which every private page and action calls too.
- `src/app/(auth)` holds the account screens; `src/app/(app)` holds everything behind login.
- `src/brand/app-icon.svg` is the source for every icon. `npm run icons` exports them.

No Supabase admin key is used anywhere, because it would skip Row Level Security.
