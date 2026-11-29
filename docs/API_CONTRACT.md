# API contract the frontend assumes

The brief did not include the Worker's schemas, so these are **assumptions**. Every response is validated with Zod (`src/lib/api/schemas.ts`); a mismatch shows an explicit "unexpected response" error rather than wrong data. Adjust the schemas and `src/lib/api/endpoints.ts` to match the real API.

Base: `NEXT_PUBLIC_API_BASE_URL`. Every request sends `Authorization: Bearer <supabase access token>` and `X-Timezone: <IANA zone>`. Dates are `YYYY-MM-DD` in the user's time zone, never UTC-derived. The server should use the same zone for "today" and daily totals.
Errors: `{ "error": { "message", "code" } }` or `{ "message" }`. 401 triggers one token refresh and retry, then sign-out.

| Endpoint | Notes |
|---|---|
| GET/PATCH/DELETE `/api/v1/profile` | profile incl. targets, units, timezone, timezoneAuto, dietaryPreferences, allergies, budget, notifications. DELETE must remove data and the auth user server-side. |
| POST `/api/v1/onboarding` | idempotent upsert (also used for edits) |
| POST `/api/v1/calculations` | returns BMI, maintenance kcal, target kcal, macros for an onboarding payload |
| GET `/api/v1/meals?date=` / POST `/api/v1/food` `{entries}` / PATCH, DELETE `/api/v1/food/:id` | daily log `{date, entries}` |
| POST `/api/v1/food/search` | `{q}` search; `{text}` natural-language parse |
| POST `/api/v1/food/scan` | multipart `image`; returns `{items, notes}` with confidence. Nothing is saved until the user confirms. |
| GET `/api/v1/plans?from&to`, POST `/api/v1/plans/generate`, PATCH `/api/v1/plans/meals/:id`, POST `/plans/meals/:id/regenerate`, PATCH `/plans/meals/:id/items/:itemId` | `{meals}` |
| GET `/api/v1/progress?range=7d\|30d\|90d\|all`, POST `/api/v1/progress/weight` | `{startingWeightKg, currentWeightKg, targetWeightKg, weights[], daily[]}` |
| GET/POST/DELETE `/api/v1/ai/chat` | history, send `{message, date}` returns both messages, clear |
| POST `/api/v1/ai/recommendations` | `{items}` |

Weights are kg and heights cm on the wire; the UI converts for display.
