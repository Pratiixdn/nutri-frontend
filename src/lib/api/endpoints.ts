// Adapter between the Worker's real API (backend docs/API.md) and the frontend types in schemas.ts.
// Wire schemas = what the Worker sends. toX() = what the UI expects.
// Requires client.ts to unwrap { data } before zod parsing (see patch in chat).
// CHECK = value guessed from docs/API.md examples. Verify against backend src/schemas.
import { z } from "zod";
import { api } from "./client";
import * as s from "./schemas";

const noBody = z.unknown();
const id = encodeURIComponent;
type Row = Record<string, unknown>;

/* ---------- helpers ---------- */

const num = z.coerce.number(); // Postgres numerics may arrive as strings
const numN = z.coerce.number().nullish();
const nn = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const ss = (v: unknown): string | null => (typeof v === "string" ? v : null);
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const clean = (o: Row): Row => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateKey = (iso: string | null | undefined, fallback = "") => {
  if (!iso) return fallback;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? fallback : new Intl.DateTimeFormat("en-CA", { timeZone: zone() }).format(d);
};
const todayKey = () => dateKey(new Date().toISOString());
const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Today = let the server stamp "now". Other days = noon local time on that date. */
const loggedAt = (date: string) => (date === todayKey() ? undefined : new Date(`${date}T12:00:00`).toISOString());

/* ---------- enum maps (CHECK) ---------- */

const GOAL_IN: Record<string, s.Goal> = {
  lose_weight: "lose_weight",
  gain_weight: "gain_weight",
  build_muscle: "gain_weight_build_muscle",
  gain_weight_build_muscle: "gain_weight_build_muscle",
  lose_weight_build_muscle: "lose_weight_build_muscle",
};
const GOAL_OUT: Record<s.Goal, string> = {
  lose_weight: "lose_weight",
  gain_weight: "gain_weight",
  gain_weight_build_muscle: "build_muscle",
  lose_weight_build_muscle: "lose_weight",
};
const ACT_IN: Record<string, s.DailyActivity> = {
  sedentary: "sedentary",
  lightly_active: "light",
  moderately_active: "moderate",
  very_active: "active",
  extra_active: "very_active",
};
const ACT_OUT: Record<s.DailyActivity, string> = {
  sedentary: "sedentary",
  light: "lightly_active",
  moderate: "moderately_active",
  active: "very_active",
  very_active: "extra_active",
};

/* ---------- profile ---------- */

const wireProfile = z
  .object({
    profile: z.record(z.unknown()).nullable(),
    nutrition_target: z
      .object({
        maintenance_calories_kcal: num,
        target_calories_kcal: num,
        protein_target_g: num,
        carbs_target_g: num,
        fat_target_g: num,
      })
      .passthrough()
      .nullish(),
  })
  .passthrough();

function toProfile(w: z.infer<typeof wireProfile>): s.Profile {
  const p = (w.profile ?? {}) as Row;
  const t = w.nutrition_target;
  const level = ss(p.activity_level);
  return s.profileSchema.parse({
    id: ss(p.id) ?? ss(p.user_id) ?? "me",
    email: ss(p.email),
    displayName: ss(p.display_name) ?? ss(p.name),
    onboardingCompleted: typeof p.onboarding_completed === "boolean" ? p.onboarding_completed : Boolean(t), // CHECK column name
    age: nn(p.age),
    sex: ss(p.sex_for_calculations),
    heightCm: nn(p.height_cm),
    startingWeightKg: nn(p.starting_weight_kg),
    currentWeightKg: nn(p.current_weight_kg),
    targetWeightKg: nn(p.target_weight_kg),
    goal: GOAL_IN[ss(p.fitness_goal) ?? ""] ?? null,
    activity: level
      ? {
          dailyActivity: ACT_IN[level] ?? "moderate",
          workoutMinutes: nn(p.workout_duration_minutes) ?? 0,
          workoutIntensity: ss(p.workout_intensity) ?? "moderate",
          resistanceDaysPerWeek: Math.min(7, nn(p.training_frequency) ?? 0),
          cardioDaysPerWeek: 0,
        }
      : null,
    monthlyChangeKg: null,
    trainingExperience: null,
    units: ss(p.preferred_units) ?? "metric", // CHECK column name
    timezone: ss(p.timezone) ?? "UTC",
    timezoneAuto: true,
    dietaryPreferences: arr(p.dietary_preferences),
    allergies: arr(p.allergies),
    budget: ss(p.budget_preference),
    targets: t
      ? {
          maintenanceKcal: t.maintenance_calories_kcal,
          targetKcal: t.target_calories_kcal,
          proteinG: t.protein_target_g,
          carbsG: t.carbs_target_g,
          fatG: t.fat_target_g,
        }
      : null,
  });
}

const getProfile = async (signal?: AbortSignal) => toProfile(await api("/api/v1/profile", { schema: wireProfile, signal }));

export const profileApi = {
  get: getProfile,
  /** Profile fields -> PUT /profile. Preference fields -> PUT /settings. */
  update: async (patch: s.ProfilePatch) => {
    const prof = clean({
      age: patch.age,
      sex_for_calculations: patch.sex,
      height_cm: patch.heightCm,
      current_weight_kg: patch.currentWeightKg,
      target_weight_kg: patch.targetWeightKg,
      fitness_goal: patch.goal ? GOAL_OUT[patch.goal] : undefined,
      activity_level: patch.activity ? ACT_OUT[patch.activity.dailyActivity] : undefined,
      workout_duration_minutes: patch.activity?.workoutMinutes,
      workout_intensity: patch.activity?.workoutIntensity,
      training_frequency: patch.activity ? Math.min(7, patch.activity.resistanceDaysPerWeek + patch.activity.cardioDaysPerWeek) : undefined,
    });
    const prefs = clean({
      dietary_preferences: patch.dietaryPreferences,
      allergies: patch.allergies,
      budget_preference: patch.budget,
      preferred_units: patch.units,
      timezone: patch.timezone,
    });
    if (Object.keys(prof).length) await api("/api/v1/profile", { method: "PUT", body: prof, schema: noBody });
    if (Object.keys(prefs).length) await api("/api/v1/settings", { method: "PUT", body: prefs, schema: noBody });
    return getProfile();
  },
  /** Deletes all user data and the auth user (server-side). */
  remove: async () => {
    await api("/api/v1/account", { method: "DELETE", body: { confirm: "DELETE" }, schema: noBody });
  },
};

/* ---------- onboarding / calculations ---------- */

const planInput = (p: s.OnboardingPayload) => ({
  age: p.age,
  sex_for_calculations: p.sex,
  height_cm: p.heightCm,
  activity_level: ACT_OUT[p.activity.dailyActivity],
 training_frequency: Math.min(7, p.activity.resistanceDaysPerWeek + p.activity.cardioDaysPerWeek),
  workout_duration_minutes: p.activity.workoutMinutes,
  workout_intensity: p.activity.workoutIntensity,
});

export const onboardingApi = {
  complete: async (p: s.OnboardingPayload) => {
    await api("/api/v1/onboarding", {
      method: "POST",
      body: clean({
        ...planInput(p),
        current_weight_kg: p.weightKg,
        target_weight_kg: p.targetWeightKg ?? undefined,
        fitness_goal: GOAL_OUT[p.goal],
        timezone: p.timezone,
        desired_weekly_change_kg: p.monthlyChangeKg ? Math.round((p.monthlyChangeKg / 4.345) * 100) / 100 : undefined,
        confirm_update: false,
      }),
      schema: noBody,
    });
    return getProfile();
  },
};

const wireCalc = z.object({}).passthrough();

export const calculationsApi = {
  calculate: async (p: s.OnboardingPayload, signal?: AbortSignal) => {
    const d = (await api("/api/v1/calculations/calories", {
      method: "POST",
      body: clean({ ...planInput(p), weight_kg: p.weightKg, target_weight_kg: p.targetWeightKg ?? undefined, goal: GOAL_OUT[p.goal] }), // CHECK field names
      schema: wireCalc,
      signal,
    })) as Row;
    const plan = ((d.plan as Row | undefined) ?? d) as Row;
    const bmi = (plan.bmi ?? {}) as Row;
    const macros = (plan.macros ?? {}) as Row;
    const safety = (plan.safety ?? {}) as Row;
    const weekly = nn(plan.expected_weekly_change_kg);
    if (nn(plan.target_calories_kcal) == null || nn(macros.protein_g) == null) {
      throw new Error(arr(safety.messages)[0] ?? `No calorie plan available (status: ${ss(plan.status) ?? "unknown"}).`);
    }
    return s.calculationSchema.parse({
      bmi: nn(bmi.bmi),
      bmiCategory: ss(bmi.category),
      maintenanceKcal: nn(plan.maintenance_kcal),
      targetKcal: nn(plan.target_calories_kcal),
      proteinG: nn(macros.protein_g),
      carbsG: nn(macros.carbs_g),
      fatG: nn(macros.fat_g),
      expectedMonthlyChangeKg: weekly == null ? null : Math.round(weekly * 4.345 * 10) / 10,
      warnings: arr(safety.messages),
    });
  },
};

/* ---------- food ---------- */

const wireEntry = z
  .object({
    id: z.string(),
    food_name: z.string(),
    quantity: numN,
    serving_unit: z.string().nullish(),
    weight_grams: numN,
    calories: num,
    protein_g: num,
    carbs_g: num,
    fat_g: num,
    source: z.string().nullish(),
    meal_type: s.mealTypeSchema.catch("snack"),
    logged_at: z.string().nullish(),
  })
  .passthrough();
type WireEntry = z.infer<typeof wireEntry>;

const SOURCE: Record<string, s.FoodSource> = { ai: "scan", manual: "quick", plan: "plan", text: "text" };

const toEntry = (e: WireEntry, date?: string): s.FoodEntry => ({
  id: e.id,
  date: date ?? dateKey(e.logged_at, todayKey()),
  mealType: e.meal_type,
  name: e.food_name,
  quantity: e.quantity ?? 1,
  servingUnit: e.serving_unit ?? "g",
  weightG: e.weight_grams ?? null,
  calories: e.calories,
  proteinG: e.protein_g,
  carbsG: e.carbs_g,
  fatG: e.fat_g,
  source: SOURCE[(e.source ?? "").toLowerCase()] ?? "search",
});

const toWirePatch = (p: Partial<s.FoodEntryInput>) =>
  clean({
    food_name: p.name,
    quantity: p.quantity,
    serving_unit: p.servingUnit,
    weight_grams: p.weightG ?? undefined,
    calories: p.calories,
    protein_g: p.proteinG,
    carbs_g: p.carbsG,
    fat_g: p.fatG,
    meal_type: p.mealType,
  });

const wireFood = z
  .object({
    id: z.string(),
    name: z.string(),
    brand: z.string().nullish(),
    per_100g: z.object({ calories_kcal: num, protein_g: num, carbs_g: num, fat_g: num }),
    serving_size_g: numN,
    serving_description: z.string().nullish(),
  })
  .passthrough();

const round1 = (n: number) => Math.round(n * 10) / 10;

const toSearchItem = (f: z.infer<typeof wireFood>): s.FoodSearchItem => {
  const w = f.serving_size_g ?? 100;
  const k = w / 100;
  return {
    id: f.id,
    name: f.name,
    brand: f.brand ?? null,
    servingUnit: f.serving_description ?? `${w} g`,
    servingWeightG: w,
    calories: round1(f.per_100g.calories_kcal * k),
    proteinG: round1(f.per_100g.protein_g * k),
    carbsG: round1(f.per_100g.carbs_g * k),
    fatG: round1(f.per_100g.fat_g * k),
  };
};

const CONFIDENCE: Record<string, number> = { high: 0.9, medium: 0.6, low: 0.3 };

const wireRecognition = z
  .object({
    items: z.array(
      z
        .object({
          name: z.string(),
          confidence: z.union([z.string(), z.number()]).nullish(),
          quantity: z.object({ amount: numN, unit: z.string().nullish() }).nullish(),
          weight_grams: numN,
          nutrition: z.object({ calories_kcal: num, protein_g: num, carbs_g: num, fat_g: num }).nullish(),
        })
        .passthrough(),
    ),
    notes: z.string().nullish(),
  })
  .passthrough();

const toRecognition = (w: z.infer<typeof wireRecognition>) => ({
  notes: w.notes ?? null,
  items: w.items.map((i) => {
    const hasQty = i.quantity?.amount != null;
    return {
      name: i.name,
      quantity: hasQty ? (i.quantity?.amount as number) : (i.weight_grams ?? 1),
      servingUnit: hasQty ? (i.quantity?.unit ?? "serving") : i.weight_grams ? "g" : "serving",
      weightG: i.weight_grams ?? null,
      calories: i.nutrition?.calories_kcal ?? 0,
      proteinG: i.nutrition?.protein_g ?? 0,
      carbsG: i.nutrition?.carbs_g ?? 0,
      fatG: i.nutrition?.fat_g ?? 0,
      confidence: typeof i.confidence === "number" ? i.confidence : (CONFIDENCE[i.confidence ?? ""] ?? null),
    };
  }),
});

export const foodApi = {
  /** Frontend sends already-confirmed numbers, so log them as manual entries (one POST each). */
  create: async (entries: s.FoodEntryInput[]) => {
    const rows = await Promise.all(
      entries.map((e) =>
        api("/api/v1/food/manual", {
          method: "POST",
          body: clean({ ...toWirePatch(e), logged_at: loggedAt(e.date) }), // CHECK: drop logged_at/weight_grams if Worker rejects unknown keys
          schema: wireEntry,
        }),
      ),
    );
    return { entries: rows.map((r, i) => toEntry(r, entries[i]?.date)) };
  },
  update: async (entryId: string, patch: Partial<s.FoodEntryInput>) =>
    toEntry(await api(`/api/v1/food/${id(entryId)}`, { method: "PUT", body: toWirePatch(patch), schema: wireEntry }), patch.date),
  remove: async (entryId: string) => {
    await api(`/api/v1/food/${id(entryId)}`, { method: "DELETE", schema: noBody });
  },
  search: async (q: string, signal?: AbortSignal) => {
    const rows = await api("/api/v1/food/search", { query: { q }, schema: z.array(wireFood), signal });
    return { items: rows.map(toSearchItem) };
  },
  /** Natural-language entry: "2 eggs and a slice of toast" -> estimated items to confirm. */
  parseText: async (text: string) =>
    toRecognition(await api("/api/v1/food/parse", { method: "POST", body: { text }, schema: wireRecognition })),
  scan: async (file: File, onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("store_image", "false"); // no R2 bucket bound
    return toRecognition(await api("/api/v1/food/scan", { method: "POST", formData, onProgress, schema: wireRecognition }));
  },
};

export const mealsApi = {
  day: async (date: string, signal?: AbortSignal) => {
    const rows = await api("/api/v1/food/diary", { query: { date, tz: zone() }, schema: z.array(wireEntry), signal });
    return { date, entries: rows.map((r) => toEntry(r, date)) };
  },
};

/* ---------- plans: NOT ADAPTED YET ---------- */
// docs/API.md has no GET /plans, no PATCH /plans/meals/:id, no per-item PATCH. Need the route list
// (backend: Select-String -Path src\routes\plans.ts -Pattern "\.(get|post|put|patch|delete)\(")
// These calls still use the old assumed contract and will fail until mapped.

export const plansApi = {
  get: (from: string, to: string, signal?: AbortSignal) => api("/api/v1/plans", { query: { from, to }, schema: s.planSchema, signal }),
  generate: (from: string, to: string) => api("/api/v1/plans", { method: "POST", body: { from, to }, schema: s.planSchema }),
  regenerateMeal: (mealId: string) => api(`/api/v1/plans/meals/${id(mealId)}/regenerate`, { method: "POST", schema: s.plannedMealSchema }),
  updateMeal: (mealId: string, patch: { eaten: boolean }) =>
    api(`/api/v1/plans/meals/${id(mealId)}`, { method: "PATCH", body: patch, schema: s.plannedMealSchema }),
  updateItem: (mealId: string, itemId: string, patch: { quantity?: number; weightG?: number; replaceWithFoodId?: string }) =>
    api(`/api/v1/plans/meals/${id(mealId)}/items/${id(itemId)}`, { method: "PATCH", body: patch, schema: s.plannedMealSchema }),
};

/* ---------- progress ---------- */

const wireWeights = z
  .object({
    series: z.array(z.object({ date: z.string(), weight_kg: num })),
    target_progress: z
      .object({ start_weight_kg: numN, current_weight_kg: numN, target_weight_kg: numN })
      .passthrough()
      .nullish(),
  })
  .passthrough();

const wireDaily = z
  .object({
    series: z.array(
      z.object({ date: z.string(), calories_kcal: num, protein_g: num, carbs_g: num, fat_g: num, entries: numN }).passthrough(),
    ),
  })
  .passthrough();

export const progressApi = {
  get: async (range: s.Range, signal?: AbortSignal) => {
    const span = { "7d": 7, "30d": 30, "90d": 90, all: 90 }[range]; // Worker caps daily series at 93 days
    const to = todayKey();
    const from = addDays(to, -(span - 1));
    const [w, d] = await Promise.all([
      api("/api/v1/progress/weight-history", { schema: wireWeights, signal }),
      api("/api/v1/progress/daily", { query: { from, to, tz: zone() }, schema: wireDaily, signal }),
    ]);
    const tp = w.target_progress;
    return {
      startingWeightKg: tp?.start_weight_kg ?? null,
      currentWeightKg: tp?.current_weight_kg ?? null,
      targetWeightKg: tp?.target_weight_kg ?? null,
      weights: w.series
        .map((x) => ({ date: x.date.slice(0, 10), weightKg: x.weight_kg }))
        .filter((x) => range === "all" || x.date >= from),
      daily: d.series
        .filter((x) => (x.entries ?? 1) > 0)
        .map((x) => ({ date: x.date.slice(0, 10), calories: x.calories_kcal, proteinG: x.protein_g, carbsG: x.carbs_g, fatG: x.fat_g })),
    };
  },
  logWeight: async (entry: { date: string; weightKg: number }) => {
    await api("/api/v1/progress/weight", {
      method: "POST",
      body: clean({ weight_kg: entry.weightKg, logged_at: loggedAt(entry.date) }),
      schema: noBody,
    });
    return entry;
  },
};

/* ---------- AI ---------- */

const wireMsg = z
  .object({ id: z.string(), role: z.enum(["user", "assistant"]), content: z.string(), created_at: z.string() })
  .passthrough();
const toMsg = (m: z.infer<typeof wireMsg>): s.ChatMessage => ({ id: m.id, role: m.role, content: m.content, createdAt: m.created_at });

export const aiApi = {
  history: async (signal?: AbortSignal) => {
    const d = await api("/api/v1/ai/chat/history", {
      query: { limit: "50" },
      schema: z.union([z.array(wireMsg), z.object({ messages: z.array(wireMsg) })]),
      signal,
    });
    return { messages: (Array.isArray(d) ? d : d.messages).map(toMsg) };
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  send: async (message: string, date?: string) => {
    const d = await api("/api/v1/ai/chat", { method: "POST", body: { message }, schema: z.object({ reply: wireMsg }), timeoutMs: 60_000 });
    return {
      userMessage: { id: `local-${Date.now()}`, role: "user" as const, content: message, createdAt: new Date().toISOString() },
      assistantMessage: toMsg(d.reply),
    };
  },
  // NOT ADAPTED: Worker has no DELETE /ai/chat and no meal-ideas endpoint
  // (POST /ai/recommendations is the weekly calorie-adjustment feature, a different shape).
  clear: async () => {
    await api("/api/v1/ai/chat", { method: "DELETE", schema: noBody });
  },
  recommend: (date: string, mealType?: s.MealType) =>
    api("/api/v1/ai/recommendations", { query: { date, mealType }, schema: s.recommendationsSchema, timeoutMs: 60_000 }),
};