// Single source of truth for the frontend <-> Cloudflare Worker contract.
// Every response is validated against these. See docs/API_CONTRACT.md.
import { z } from "zod";

const nul = <T extends z.ZodTypeAny>(s: T) => s.nullable().default(null);

export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const sexSchema = z.enum(["male", "female"]);
export const unitSystemSchema = z.enum(["metric", "imperial"]);
export const goalSchema = z.enum(["gain_weight", "lose_weight", "gain_weight_build_muscle", "lose_weight_build_muscle"]);
export const mealTypeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);
export const dailyActivitySchema = z.enum(["sedentary", "light", "moderate", "active", "very_active"]);
export const intensitySchema = z.enum(["low", "moderate", "high"]);
export const experienceSchema = z.enum(["beginner", "intermediate", "advanced"]);
export const budgetSchema = z.enum(["low", "medium", "high"]);
export const rangeSchema = z.enum(["7d", "30d", "90d", "all"]);
export const foodSourceSchema = z.enum(["search", "text", "scan", "quick", "plan"]);

export type Sex = z.infer<typeof sexSchema>;
export type Goal = z.infer<typeof goalSchema>;
export type MealType = z.infer<typeof mealTypeSchema>;
export type DailyActivity = z.infer<typeof dailyActivitySchema>;
export type Intensity = z.infer<typeof intensitySchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type Budget = z.infer<typeof budgetSchema>;
export type Range = z.infer<typeof rangeSchema>;
export type FoodSource = z.infer<typeof foodSourceSchema>;

export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];
export const mealLabel: Record<MealType, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks" };

/* ---------- onboarding / calculations ---------- */

export const bodySchema = z.object({
  age: z.number().int().min(18, "Nutrio is designed for adults (18+).").max(100),
  sex: sexSchema,
  heightCm: z.number().min(100, "Check your height.").max(250, "Check your height."),
  weightKg: z.number().min(30, "Check your weight.").max(300, "Check your weight."),
});

export const activitySchema = z.object({
  dailyActivity: dailyActivitySchema,
  workoutMinutes: z.number().int().min(0).max(300),
  workoutIntensity: intensitySchema,
  resistanceDaysPerWeek: z.number().int().min(0).max(7),
  cardioDaysPerWeek: z.number().int().min(0).max(7),
});
export type Activity = z.infer<typeof activitySchema>;

export const onboardingPayloadSchema = bodySchema.extend({
  units: unitSystemSchema,
  timezone: z.string(),
  goal: goalSchema,
  activity: activitySchema,
  targetWeightKg: z.number().nullable(),
  /** Magnitude in kg per month; direction follows the goal. */
  monthlyChangeKg: z.number().min(0).nullable(),
  trainingExperience: experienceSchema.nullable(),
});
export type OnboardingPayload = z.infer<typeof onboardingPayloadSchema>;

export const calculationSchema = z.object({
  bmi: nul(z.number()),
  bmiCategory: nul(z.string()),
  maintenanceKcal: z.number(),
  targetKcal: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  expectedMonthlyChangeKg: nul(z.number()),
  warnings: z.array(z.string()).default([]),
});
export type Calculation = z.infer<typeof calculationSchema>;

/* ---------- profile ---------- */

export const profileSchema = z.object({
  id: z.string(),
  email: nul(z.string()),
  displayName: nul(z.string()),
  onboardingCompleted: z.boolean(),
  age: nul(z.number()),
  sex: nul(sexSchema),
  heightCm: nul(z.number()),
  startingWeightKg: nul(z.number()),
  currentWeightKg: nul(z.number()),
  targetWeightKg: nul(z.number()),
  goal: nul(goalSchema),
  activity: nul(activitySchema),
  monthlyChangeKg: nul(z.number()),
  trainingExperience: nul(experienceSchema),
  units: unitSystemSchema.default("metric"),
  timezone: z.string().default("UTC"),
  /** true: follow the device timezone. false: use `timezone` as chosen by the user. */
  timezoneAuto: z.boolean().default(true),
  dietaryPreferences: z.array(z.string()).default([]),
  allergies: z.array(z.string()).default([]),
  budget: nul(budgetSchema),
  notifications: z.object({ mealReminders: z.boolean(), weeklySummary: z.boolean() }).default({ mealReminders: false, weeklySummary: false }),
  targets: nul(
    z.object({
      maintenanceKcal: z.number(),
      targetKcal: z.number(),
      proteinG: z.number(),
      carbsG: z.number(),
      fatG: z.number(),
    }),
  ),
});
export type Profile = z.infer<typeof profileSchema>;
export type Targets = NonNullable<Profile["targets"]>;

export const profilePatchSchema = profileSchema
  .pick({
    displayName: true,
    age: true,
    sex: true,
    heightCm: true,
    currentWeightKg: true,
    targetWeightKg: true,
    goal: true,
    activity: true,
    monthlyChangeKg: true,
    trainingExperience: true,
    units: true,
    timezone: true,
    timezoneAuto: true,
    dietaryPreferences: true,
    allergies: true,
    budget: true,
    notifications: true,
  })
  .partial();
export type ProfilePatch = z.infer<typeof profilePatchSchema>;

/* ---------- food ---------- */

export const totalsSchema = z.object({ calories: z.number(), proteinG: z.number(), carbsG: z.number(), fatG: z.number() });

export const foodEntrySchema = z.object({
  id: z.string(),
  date: dateKeySchema,
  mealType: mealTypeSchema,
  name: z.string(),
  quantity: z.number(),
  servingUnit: z.string(),
  weightG: nul(z.number()),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  source: foodSourceSchema.default("search"),
});
export type FoodEntry = z.infer<typeof foodEntrySchema>;
export type FoodEntryInput = Omit<FoodEntry, "id">;

export const dailyLogSchema = z.object({ date: dateKeySchema, entries: z.array(foodEntrySchema) });
export type DailyLog = z.infer<typeof dailyLogSchema>;

export const createEntriesResponseSchema = z.object({ entries: z.array(foodEntrySchema) });

/** One serving of a database food. */
export const foodSearchItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  brand: nul(z.string()),
  servingUnit: z.string(),
  servingWeightG: nul(z.number()),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
});
export type FoodSearchItem = z.infer<typeof foodSearchItemSchema>;
export const foodSearchResponseSchema = z.object({ items: z.array(foodSearchItemSchema) });

/** AI-estimated item from a photo or a sentence. Always shown to the user for correction. */
export const recognizedItemSchema = z.object({
  name: z.string(),
  quantity: z.number(),
  servingUnit: z.string(),
  weightG: nul(z.number()),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  /** 0..1 */
  confidence: nul(z.number().min(0).max(1)),
});
export type RecognizedItem = z.infer<typeof recognizedItemSchema>;
export const recognitionResponseSchema = z.object({ items: z.array(recognizedItemSchema), notes: nul(z.string()) });

/* ---------- plans ---------- */

export const plannedItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  quantity: z.number(),
  servingUnit: z.string(),
  weightG: nul(z.number()),
  calories: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
});
export type PlannedItem = z.infer<typeof plannedItemSchema>;

export const plannedMealSchema = z.object({
  id: z.string(),
  date: dateKeySchema,
  mealType: mealTypeSchema,
  eaten: z.boolean(),
  items: z.array(plannedItemSchema),
});
export type PlannedMeal = z.infer<typeof plannedMealSchema>;

export const planSchema = z.object({ meals: z.array(plannedMealSchema) });
export type Plan = z.infer<typeof planSchema>;

/* ---------- progress ---------- */

export const progressSchema = z.object({
  startingWeightKg: nul(z.number()),
  currentWeightKg: nul(z.number()),
  targetWeightKg: nul(z.number()),
  weights: z.array(z.object({ date: dateKeySchema, weightKg: z.number() })),
  /** One row per day that has at least one logged entry. */
  daily: z.array(z.object({ date: dateKeySchema }).merge(totalsSchema)),
});
export type Progress = z.infer<typeof progressSchema>;

/* ---------- AI ---------- */

export const chatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  createdAt: z.string(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export const chatHistorySchema = z.object({ messages: z.array(chatMessageSchema) });
export const chatReplySchema = z.object({ userMessage: chatMessageSchema, assistantMessage: chatMessageSchema });

export const recommendationsSchema = z.object({
  items: z.array(
    z.object({
      title: z.string(),
      mealType: nul(mealTypeSchema),
      reason: nul(z.string()),
      calories: z.number(),
      proteinG: z.number(),
      carbsG: z.number(),
      fatG: z.number(),
    }),
  ),
});
export type Recommendations = z.infer<typeof recommendationsSchema>;
