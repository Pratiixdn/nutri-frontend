# Nutrio (working brand name)

AI-powered nutrition and fitness frontend. Next.js 15 (App Router), strict TypeScript, Tailwind v4, Supabase Auth, TanStack Query, Recharts. Talks to a Cloudflare Workers API. No AI, USDA or service-role keys live here.

Change the brand in `src/config/brand.ts`.

## Setup
```bash
cp .env.example .env.local   # fill in the three values
npm install
npm run dev
npm test        # unit tests for time/units/nutrition logic
npm run typecheck && npm run build
```
Env: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.

## Supabase
- Auth > Providers: enable Email and Google.
- Auth > URL configuration: add `<site>/auth/callback` to Redirect URLs (localhost and your Vercel domain).
- Email confirmation: keep on; verification and reset links return through `/auth/callback`.

## Deploy (Vercel)
Import the repo, set the env vars above, deploy. On the Worker, allow your Vercel origin in CORS and the headers `Authorization`, `Content-Type`, `X-Timezone`.

## Time zone
All dates are local `YYYY-MM-DD` keys in the user's time zone (device by default; override in Settings). "Today" flips at local midnight, queries refetch and totals start fresh. See `docs/API_CONTRACT.md`.
