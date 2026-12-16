// Maps between the frontend contract (schemas.ts: camelCase, flat bodies) and the Worker API
// (snake_case, `{ data, meta }` envelope). Pure functions: no network, no React.
import type { z } from "zod";
import * as s from "./schemas";
import { ApiError } from "./client";

type RecognitionOut = z.output<typeof s.recognitionResponseSchema>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type J = Record<string, any>;

const WEEKS_PER_MONTH = 4.345;
const num = (v: unknown) => Number(v);
const numOrNull = (v: unknown) => (v == null ? null : Number(v));
const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
const pad = (n: number) => String(n).padStart(2, "0");

/** Same message the client uses when a response does not match its schema. */
export function validate<Sc extends z.ZodTypeAny>(schema: Sc, value: unknown): z.output<Sc> {
  const r = schema.safeParse(value);
  if (!r.success) {
    if (typeof process !== "undefined" && process.env.NODE_ENV !== "production") console.error("[adapter] response mismatch", r.error.issues);
    throw new ApiError("The server sent an unexpected response. Please try again or contact support.", "contract", 200);
  }
  return r.data;
}

/* ---------------- dates ---------------- */
export const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const localDate = (instant: Date | string, tz = deviceTz()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(typeof instant === "string" ? new Date(instant) : instant);
export const addDays = (date: string, days: number) => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** An instant on `date` at the current clock time (today → now). Keeps same-day entries ordered and unique. */
export function instantForDate(date: string, now = new Date()): string {
  if (date === localDate(now)) return now.toISOString();
  return new Date(`${date}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`).toISOString();
}

/* ---------------- enums ---------------- */
const GOAL_TO: Record<s.Goal, string> = {
  gain_weight: "gain_weight", lose_weight: "lose_weight", gain_weight_build_muscle: "build_muscle", lose_weight_build_muscle: "lose_weight",
};
const GOAL_FROM: Record<string, s.Goal> = { gain_weight: "gain_weight", lose_weight: "lose_weight", build_muscle: "gain_weight_build_muscle" };
const ACT_TO: Record<s.DailyActivity, string> = { sedentary: "sedentary", light: "lightly_active", moderate: "moderately_active", active: "very_active", very_active: "very_active" };
const ACT_FROM: Record<string, s.DailyActivity> = { sedentary: "sedentary", lightly_active: "light", moderately_active: "moderate", very_active: "very_active" };
const INT_TO: Record<s.Intensity, string> = { low: "light", moderate: "moderate", high: "vigorous" };
const INT_FROM: Record<string, s.Intensity> = { light: "low", moderate: "moderate", vigorous: "high" };
const SOURCE_FROM: Record<string, s.FoodSource> = { manual: "quick", AI: "text", USDA: "search" };

export const toBackendGoal = (g: s.Goal) => GOAL_TO[g];

/* ---------------- onboarding / calculations ---------------- */
export const monthlyToWeekly = (monthly: number | null | undefined) => (monthly && monthly > 0 ? round(monthly / WEEKS_PER_MONTH, 3) : null);

export function activityFields(a: s.Activity) {
  return {
    activity_level: ACT_TO[a.dailyActivity],
    training_frequency: Math.min(14, a.resistanceDaysPerWeek + a.cardioDaysPerWeek),
    workout_duration_minutes: a.workoutMinutes,
    workout_intensity: INT_TO[a.workoutIntensity],
  };
}

const settingsFor = (p: s.OnboardingPayload) => ({
  goal: p.goal, activity: p.activity, monthlyChangeKg: p.monthlyChangeKg, trainingExperience: p.trainingExperience, timezoneAuto: true,
});

export function onboardingBody(p: s.OnboardingPayload, existingSettings: J = {}): J {
  return {
    age: p.age, sex_for_calculations: p.sex, height_cm: p.heightCm, current_weight_kg: p.weightKg, target_weight_kg: p.targetWeightKg,
    fitness_goal: toBackendGoal(p.goal), ...activityFields(p.activity),
    preferred_units: p.units, timezone: p.timezone, desired_weekly_change_kg: monthlyToWeekly(p.monthlyChangeKg),
    // The calculation step already showed any warnings; a flagged plan is the conservative alternative, so accepting it is safe.
    confirm_update: true,
    app_settings: { ...existingSettings, ...settingsFor(p) },
  };
}

export function caloriesBody(p: s.OnboardingPayload): J {
  return {
    age: p.age, sex_for_calculations: p.sex, height_cm: p.heightCm, weight_kg: p.weightKg, target_weight_kg: p.targetWeightKg,
    goal: toBackendGoal(p.goal), ...activityFields(p.activity), desired_weekly_change_kg: monthlyToWeekly(p.monthlyChangeKg),
  };
}

export function calculationFrom(plan: J): s.Calculation {
  if (plan.status === "clinical_review_required" || plan.target_calories_kcal == null || !plan.macros) {
    const msg = (plan.safety?.messages as string[] | undefined)?.[0] ?? "We can't calculate targets for you automatically. Please talk to a healthcare professional.";
    throw new ApiError(msg, "http", 422, "clinical_review_required");
  }
  const warnings: string[] = [...(plan.safety?.messages ?? [])];
  return validate(s.calculationSchema, {
    bmi: plan.bmi?.bmi ?? null, bmiCategory: plan.bmi?.category ?? null,
    maintenanceKcal: plan.maintenance_kcal, targetKcal: plan.target_calories_kcal,
    proteinG: plan.macros.protein_g, carbsG: plan.macros.carbs_g, fatG: plan.macros.fat_g,
    expectedMonthlyChangeKg: plan.expected_weekly_change_kg == null ? null : round(plan.expected_weekly_change_kg * WEEKS_PER_MONTH, 1),
    warnings,
  });
}

/* ---------------- profile ---------------- */
export function profileFrom(data: J, settings: J): s.Profile {
  const p: J = data.profile ?? {};
  const t: J | null = data.nutrition_target ?? null;
  const as: J = p.app_settings ?? {};

  const storedGoal = s.goalSchema.safeParse(as.goal);
  const goal = storedGoal.success && GOAL_TO[storedGoal.data] === p.fitness_goal ? storedGoal.data : (GOAL_FROM[p.fitness_goal] ?? null);

  let activity: s.Activity | null = null;
  if (p.activity_level != null) {
    const stored = s.activitySchema.safeParse(as.activity);
    const freq = p.training_frequency ?? 0;
    activity = stored.success
      ? stored.data
      : {
          dailyActivity: ACT_FROM[p.activity_level] ?? "sedentary",
          workoutMinutes: p.workout_duration_minutes ?? 0,
          workoutIntensity: INT_FROM[p.workout_intensity] ?? "moderate",
          resistanceDaysPerWeek: Math.min(7, freq),
          cardioDaysPerWeek: Math.min(7, Math.max(freq - 7, 0)),
        };
  }
  const notif = as.notifications ?? {};
  return validate(s.profileSchema, {
    id: p.id ?? "", email: data.email ?? null, displayName: p.full_name ?? null, onboardingCompleted: Boolean(p.onboarding_completed),
    age: numOrNull(p.age), sex: p.sex_for_calculations ?? null, heightCm: numOrNull(p.height_cm),
    startingWeightKg: numOrNull(p.starting_weight_kg), currentWeightKg: numOrNull(p.current_weight_kg), targetWeightKg: numOrNull(p.target_weight_kg),
    goal, activity, monthlyChangeKg: numOrNull(as.monthlyChangeKg), trainingExperience: as.trainingExperience ?? null,
    units: p.preferred_units ?? "metric", timezone: p.timezone ?? "UTC", timezoneAuto: typeof as.timezoneAuto === "boolean" ? as.timezoneAuto : true,
    dietaryPreferences: p.dietary_preferences ?? [], allergies: p.allergies ?? [], budget: settings?.budget_preference ?? null,
    notifications: { mealReminders: Boolean(notif.mealReminders), weeklySummary: Boolean(notif.weeklySummary) },
    targets: t ? { maintenanceKcal: num(t.maintenance_calories_kcal), targetKcal: num(t.target_calories_kcal), proteinG: num(t.protein_target_g), carbsG: num(t.carbs_target_g), fatG: num(t.fat_target_g) } : null,
  });
}

const PLAN_KEYS: (keyof s.ProfilePatch)[] = ["age", "sex", "heightCm", "currentWeightKg", "targetWeightKg", "goal", "activity", "monthlyChangeKg"];

/** Returns the PUT /profile body, whether targets should be recalculated, and whether /settings must be written. */
export function patchToBackend(patch: s.ProfilePatch, currentSettings: J): { body: J; planChanged: boolean } {
  const body: J = {};
  const settings: J = { ...currentSettings };
  let settingsTouched = false;
  const set = (k: string, v: unknown) => { settings[k] = v; settingsTouched = true; };

  if (patch.displayName !== undefined) body.full_name = patch.displayName ?? undefined;
  if (patch.age != null) body.age = patch.age;
  if (patch.sex != null) body.sex_for_calculations = patch.sex;
  if (patch.heightCm != null) body.height_cm = patch.heightCm;
  if (patch.currentWeightKg != null) body.current_weight_kg = patch.currentWeightKg;
  if (patch.targetWeightKg !== undefined) body.target_weight_kg = patch.targetWeightKg;
  if (patch.goal != null) { body.fitness_goal = toBackendGoal(patch.goal); set("goal", patch.goal); }
  if (patch.activity != null) { Object.assign(body, activityFields(patch.activity)); set("activity", patch.activity); }
  if (patch.monthlyChangeKg !== undefined) set("monthlyChangeKg", patch.monthlyChangeKg);
  if (patch.trainingExperience !== undefined) set("trainingExperience", patch.trainingExperience);
  if (patch.timezoneAuto !== undefined) set("timezoneAuto", patch.timezoneAuto);
  if (patch.notifications !== undefined) set("notifications", patch.notifications);
  if (patch.units != null) body.preferred_units = patch.units;
  if (patch.timezone != null) body.timezone = patch.timezone;
  if (patch.dietaryPreferences != null) body.dietary_preferences = patch.dietaryPreferences;
  if (patch.allergies != null) body.allergies = patch.allergies;
  if (settingsTouched) body.app_settings = settings;
  return { body, planChanged: PLAN_KEYS.some((k) => patch[k] !== undefined) };
}

/** Rebuild an onboarding payload from a saved profile (to recalculate targets after edits). */
export function payloadFromProfile(p: s.Profile): s.OnboardingPayload | null {
  const r = s.onboardingPayloadSchema.safeParse({
    age: p.age, sex: p.sex, heightCm: p.heightCm, weightKg: p.currentWeightKg, units: p.units, timezone: p.timezone, goal: p.goal,
    activity: p.activity, targetWeightKg: p.targetWeightKg, monthlyChangeKg: p.monthlyChangeKg, trainingExperience: p.trainingExperience,
  });
  return r.success ? r.data : null;
}

/* ---------------- food ---------------- */
export function entryFrom(e: J, tz = deviceTz()): s.FoodEntry {
  return validate(s.foodEntrySchema, {
    id: e.id, date: localDate(e.logged_at, tz), mealType: e.meal_type, name: e.food_name, quantity: num(e.quantity),
    servingUnit: e.serving_unit, weightG: numOrNull(e.weight_grams), calories: num(e.calories), proteinG: num(e.protein_g),
    carbsG: num(e.carbs_g), fatG: num(e.fat_g), source: SOURCE_FROM[e.source] ?? "quick",
  });
}

export function manualBody(e: s.FoodEntryInput, requestId: string): J {
  return {
    food_name: e.name, quantity: e.quantity, serving_unit: e.servingUnit || "serving", weight_grams: e.weightG && e.weightG > 0 ? e.weightG : null,
    calories: e.calories, protein_g: e.proteinG, carbs_g: e.carbsG, fat_g: e.fatG, meal_type: e.mealType,
    logged_at: instantForDate(e.date), request_id: requestId,
  };
}

export function entryPatchBody(p: Partial<s.FoodEntryInput>): J {
  const b: J = {};
  if (p.name !== undefined) b.food_name = p.name;
  if (p.quantity !== undefined) b.quantity = p.quantity;
  if (p.servingUnit !== undefined) b.serving_unit = p.servingUnit || "serving";
  if (p.weightG != null && p.weightG > 0) b.weight_grams = p.weightG;
  if (p.calories !== undefined) b.calories = p.calories;
  if (p.proteinG !== undefined) b.protein_g = p.proteinG;
  if (p.carbsG !== undefined) b.carbs_g = p.carbsG;
  if (p.fatG !== undefined) b.fat_g = p.fatG;
  if (p.mealType !== undefined) b.meal_type = p.mealType;
  if (p.date !== undefined) b.logged_at = instantForDate(p.date);
  return b;
}

/** One serving of a database food: the branded serving if there is one, otherwise 100 g. */
export function searchItemFrom(f: J): s.FoodSearchItem {
  const per = f.per_100g;
  const g: number = f.serving_size_g ?? 100;
  const k = g / 100;
  return {
    id: String(f.id), name: f.name, brand: f.brand ?? null,
    servingUnit: f.serving_size_g ? (f.serving_description ?? `${g} g`) : "100 g", servingWeightG: g,
    calories: round(per.calories_kcal * k, 1), proteinG: round(per.protein_g * k, 1), carbsG: round(per.carbs_g * k, 1), fatG: round(per.fat_g * k, 1),
  };
}

const CONF = { low: 0.3, medium: 0.6, high: 0.9 } as const;
const WEIGHT_CONF: Record<string, number> = { user_specified: 0.9, usda_portion: 0.8, ai_estimate: 0.5 };

/** /food/parse and /food/scan results → recognized items. Items without database nutrition go into `notes`. */
export function recognitionFrom(d: J): RecognitionOut {
  const items: s.RecognizedItem[] = [];
  const skipped: string[] = [];
  for (const it of d.items ?? []) {
    const n = it.nutrition;
    if (it.status !== "matched" || !n || it.weight_grams == null) { skipped.push(it.name); continue; }
    items.push({
      name: it.food?.name ?? it.name,
      quantity: it.quantity?.amount ?? it.weight_grams, servingUnit: it.quantity?.unit ?? "g", weightG: it.weight_grams,
      calories: n.calories_kcal, proteinG: n.protein_g, carbsG: n.carbs_g, fatG: n.fat_g,
      confidence: it.confidence ? CONF[it.confidence as keyof typeof CONF] : (WEIGHT_CONF[it.weight_source] ?? null),
    });
  }
  const notes = [d.notes, skipped.length ? `Couldn't find nutrition for: ${skipped.join(", ")}. Add them manually.` : null].filter(Boolean).join(" ");
  return validate(s.recognitionResponseSchema, { items, notes: notes || null });
}

/* ---------------- plans ---------------- */
export function plannedMealFrom(m: J): s.PlannedMeal {
  return validate(s.plannedMealSchema, {
    id: m.id, date: m.planned_date, mealType: m.meal_type, eaten: m.status === "eaten",
    items: (m.meal_items ?? []).map((i: J) => ({
      id: i.id, name: i.food_name, quantity: num(i.quantity_grams), servingUnit: "g", weightG: num(i.quantity_grams),
      calories: num(i.calories), proteinG: num(i.protein_g), carbsG: num(i.carbs_g), fatG: num(i.fat_g),
    })),
  });
}

/** New item list for PUT /meals/:id after editing one item. Database-backed items are re-priced from USDA. */
export function itemsAfterEdit(meal: J, itemId: string, patch: { quantity?: number; weightG?: number; replaceWithFoodId?: string }): J[] {
  return (meal.meal_items as J[]).map((it) => {
    const own = it.id === itemId;
    const grams = own ? (patch.weightG ?? patch.quantity ?? num(it.quantity_grams)) : num(it.quantity_grams);
    if (own && patch.replaceWithFoodId) return { external_food_id: patch.replaceWithFoodId, quantity_grams: grams };
    if (it.external_food_id) return { external_food_id: it.external_food_id, food_name: it.food_name, quantity_grams: grams };
    const r = grams / num(it.quantity_grams);
    return {
      food_name: it.food_name, quantity_grams: grams, calories: round(num(it.calories) * r, 1), protein_g: round(num(it.protein_g) * r, 1),
      carbs_g: round(num(it.carbs_g) * r, 1), fat_g: round(num(it.fat_g) * r, 1),
    };
  });
}

/* ---------------- progress ---------------- */
export const RANGE_DAYS: Record<s.Range, number> = { "7d": 7, "30d": 30, "90d": 90, all: 93 };

export function progressFrom(history: J, daily: J): s.Progress {
  const tp = history.target_progress ?? {};
  return validate(s.progressSchema, {
    startingWeightKg: tp.start_weight_kg ?? null, currentWeightKg: tp.current_weight_kg ?? null, targetWeightKg: tp.target_weight_kg ?? null,
    weights: (history.series ?? []).map((w: J) => ({ date: w.date, weightKg: num(w.weight_kg) })),
    daily: (daily.series ?? []).map((d: J) => ({ date: d.date, calories: num(d.calories_kcal), proteinG: num(d.protein_g), carbsG: num(d.carbs_g), fatG: num(d.fat_g) })),
  });
}

/* ---------------- AI ---------------- */
export const chatMessageFrom = (m: J): s.ChatMessage =>
  validate(s.chatMessageSchema, { id: m.id, role: m.role, content: m.content, createdAt: m.created_at });

export function suggestionsFrom(d: J): s.Recommendations {
  return validate(s.recommendationsSchema, {
    items: (d.suggestions ?? []).map((x: J) => ({
      title: x.title, mealType: x.meal_type ?? null, reason: x.reason ?? null,
      calories: x.totals.calories_kcal, proteinG: x.totals.protein_g, carbsG: x.totals.carbs_g, fatG: x.totals.fat_g,
    })),
  });
}
