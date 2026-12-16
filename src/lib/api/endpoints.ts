// One function per endpoint. No React in here.
// The Worker's contract differs from the shapes in ./schemas, so every call goes through ./adapter, which
// converts requests and responses. Hooks and UI keep using the same functions and types.
import { z } from "zod";
import { api, type RequestOptions } from "./client";
import * as s from "./schemas";
import * as a from "./adapter";

const noBody = z.unknown();
const id = encodeURIComponent;

/** Worker success envelope: { data, meta? } */
const envelope = z
  .object({ data: z.unknown(), meta: z.unknown().optional() })
  .refine((v) => v.data !== undefined, "Missing data envelope"); // `unknown` is optional in some zod versions
type CallOpts = Omit<RequestOptions<typeof envelope>, "schema">;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = async (path: string, opts: CallOpts = {}): Promise<any> => ((await api(path, { ...opts, schema: envelope })) as { data: unknown }).data;

async function readProfile(signal?: AbortSignal): Promise<s.Profile> {
  const [p, settings] = await Promise.all([call("/api/v1/profile", { signal }), call("/api/v1/settings", { signal })]);
  return a.profileFrom(p, settings);
}

export const profileApi = {
  get: (signal?: AbortSignal) => readProfile(signal),
  update: async (patch: s.ProfilePatch): Promise<s.Profile> => {
    const current = await call("/api/v1/profile");
    const { body, planChanged } = a.patchToBackend(patch, current.profile?.app_settings ?? {});
    if (Object.keys(body).length) await call("/api/v1/profile", { method: "PUT", body });
    if (patch.budget !== undefined) await call("/api/v1/settings", { method: "PUT", body: { budget_preference: patch.budget } });
    let profile = await readProfile();
    // The UI has no confirm step for target changes, so editing body/goal fields recalculates (and records) new targets.
    if (planChanged && profile.onboardingCompleted) {
      const payload = a.payloadFromProfile(profile);
      if (payload) {
        await call("/api/v1/onboarding", { method: "POST", body: a.onboardingBody(payload, current.profile?.app_settings ?? {}) });
        profile = await readProfile();
      }
    }
    return profile;
  },
  /** Deletes all user data and the auth user (server-side, with privileged credentials). */
  remove: async () => {
    await api("/api/v1/account", { method: "DELETE", body: { confirm: "DELETE" }, schema: noBody });
  },
};

export const onboardingApi = {
  complete: async (payload: s.OnboardingPayload): Promise<s.Profile> => {
    const current = await call("/api/v1/profile");
    await call("/api/v1/onboarding", { method: "POST", body: a.onboardingBody(payload, current.profile?.app_settings ?? {}) });
    return readProfile();
  },
};

export const calculationsApi = {
  calculate: async (payload: s.OnboardingPayload, signal?: AbortSignal): Promise<s.Calculation> =>
    a.calculationFrom(await call("/api/v1/calculations/calories", { method: "POST", body: a.caloriesBody(payload), signal })),
};

export const foodApi = {
  create: async (entries: s.FoodEntryInput[]) => {
    const tz = a.deviceTz();
    const saved = await Promise.all(entries.map((e) => call("/api/v1/food/manual", { method: "POST", body: a.manualBody(e, crypto.randomUUID()) })));
    return a.validate(s.createEntriesResponseSchema, { entries: saved.map((e) => a.entryFrom(e, tz)) });
  },
  update: async (entryId: string, patch: Partial<s.FoodEntryInput>) =>
    a.entryFrom(await call(`/api/v1/food/${id(entryId)}`, { method: "PUT", body: a.entryPatchBody(patch) })),
  remove: async (entryId: string) => {
    await api(`/api/v1/food/${id(entryId)}`, { method: "DELETE", schema: noBody });
  },
  search: async (q: string, signal?: AbortSignal) => {
    const foods = (await call("/api/v1/food/search", { query: { q }, signal })) as Record<string, unknown>[];
    return a.validate(s.foodSearchResponseSchema, { items: foods.map(a.searchItemFrom) });
  },
  /** Natural-language entry: "2 eggs and a slice of toast" -> estimated items to confirm. */
  parseText: async (text: string) => a.recognitionFrom(await call("/api/v1/food/parse", { method: "POST", body: { text }, timeoutMs: 60_000 })),
  scan: async (file: File, onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    formData.append("image", file);
    return a.recognitionFrom(await call("/api/v1/food/scan", { method: "POST", formData, onProgress }));
  },
};

export const mealsApi = {
  /** The day's food diary. */
  day: async (date: string, signal?: AbortSignal) => {
    const tz = a.deviceTz();
    const rows = (await call("/api/v1/food/diary", { query: { date, tz, limit: 200 }, signal })) as Record<string, unknown>[];
    return a.validate(s.dailyLogSchema, { date, entries: rows.map((r) => a.entryFrom(r, tz)) });
  },
};

const PLAN_CHUNK_DAYS = 3; // the Worker generates at most 3 days per request

export const plansApi = {
  get: async (from: string, to: string, signal?: AbortSignal) => {
    const rows = (await call("/api/v1/meals", { query: { from, to, limit: 100 }, signal })) as Record<string, unknown>[];
    return a.validate(s.planSchema, { meals: rows.map(a.plannedMealFrom) });
  },
  generate: async (from: string, to: string) => {
    const total = Math.min(a.daysBetween(from, to) + 1, 7);
    for (let offset = 0; offset < total; offset += PLAN_CHUNK_DAYS) {
      await call("/api/v1/plans/generate", {
        method: "POST", body: { start_date: a.addDays(from, offset), days: Math.min(PLAN_CHUNK_DAYS, total - offset), meals_per_day: 4 }, timeoutMs: 120_000,
      });
    }
    return plansApi.get(from, a.addDays(from, total - 1));
  },
  regenerateMeal: async (mealId: string) => {
    const meal = await call(`/api/v1/meals/${id(mealId)}`);
    if (!meal.plan_id) throw new Error("This meal is not part of a generated plan.");
    const res = await call(`/api/v1/plans/${id(meal.plan_id)}/replace`, { method: "POST", body: { meal_id: mealId }, timeoutMs: 90_000 });
    return a.plannedMealFrom(res.meal);
  },
  updateMeal: async (mealId: string, patch: { eaten: boolean }) =>
    a.plannedMealFrom(await call(`/api/v1/meals/${id(mealId)}`, { method: "PUT", body: { status: patch.eaten ? "eaten" : "planned" } })),
  updateItem: async (mealId: string, itemId: string, patch: { quantity?: number; weightG?: number; replaceWithFoodId?: string }) => {
    const meal = await call(`/api/v1/meals/${id(mealId)}`);
    return a.plannedMealFrom(await call(`/api/v1/meals/${id(mealId)}`, { method: "PUT", body: { items: a.itemsAfterEdit(meal, itemId, patch) } }));
  },
};

export const progressApi = {
  get: async (range: s.Range, signal?: AbortSignal) => {
    const tz = a.deviceTz();
    const to = a.localDate(new Date(), tz);
    const from = a.addDays(to, -(a.RANGE_DAYS[range] - 1));
    const [history, daily] = await Promise.all([
      call("/api/v1/progress/weight-history", { query: { from: range === "all" ? undefined : from, limit: 1000 }, signal }),
      call("/api/v1/progress/daily", { query: { from, to, tz }, signal }),
    ]);
    return a.progressFrom(history, daily);
  },
  logWeight: async (entry: { date: string; weightKg: number }) => {
    const row = await call("/api/v1/progress/weight", { method: "POST", body: { weight_kg: entry.weightKg, logged_at: a.instantForDate(entry.date) } });
    return a.validate(z.object({ date: s.dateKeySchema, weightKg: z.number() }), { date: entry.date, weightKg: Number(row.weight_kg) });
  },
};

export const aiApi = {
  history: async (signal?: AbortSignal) => {
    const rows = (await call("/api/v1/ai/chat/history", { query: { limit: 100 }, signal })) as Record<string, unknown>[];
    return a.validate(s.chatHistorySchema, { messages: rows.map(a.chatMessageFrom) });
  },
  send: async (message: string, _date: string) => {
    const d = await call("/api/v1/ai/chat", { method: "POST", body: { message }, timeoutMs: 60_000 });
    const userMessage = d.user_message
      ? a.chatMessageFrom(d.user_message)
      : { id: crypto.randomUUID(), role: "user" as const, content: message, createdAt: new Date().toISOString() };
    return a.validate(s.chatReplySchema, { userMessage, assistantMessage: a.chatMessageFrom(d.reply) });
  },
  clear: async () => {
    await api("/api/v1/ai/chat/history", { method: "DELETE", schema: noBody });
  },
  recommend: async (date: string, mealType?: s.MealType) =>
    a.suggestionsFrom(await call("/api/v1/ai/suggestions", { method: "POST", body: { date, meal_type: mealType, count: 3 }, timeoutMs: 60_000 })),
};
