// Form-side model for the wizard. Values live in the user's chosen units; toPayload() converts to metric for the API.
import { z } from "zod";
import {
  dailyActivitySchema,
  experienceSchema,
  goalSchema,
  onboardingPayloadSchema,
  sexSchema,
  type DailyActivity,
  type Experience,
  type Goal,
  type Intensity,
  type OnboardingPayload,
  type Profile,
  type Sex,
} from "@/lib/api/schemas";
import { buildsMuscle, targetWeightCheck } from "@/lib/nutrition";
import { cmToFtIn, fromDisplayWeight, ftInToCm, toDisplayWeight, type UnitSystem } from "@/lib/units";

export interface FormValues {
  units: UnitSystem;
  age: number;
  sex: Sex;
  heightCm: number;
  heightFt: number;
  heightIn: number;
  weight: number;
  goal: Goal;
  dailyActivity: DailyActivity;
  workoutMinutes: number;
  workoutIntensity: Intensity;
  resistanceDays: number;
  cardioDays: number;
  targetWeight: number | null;
  monthlyChange: number | null;
  trainingExperience: Experience | null;
}

export const STEPS = ["About you", "Goal", "Activity", "Target", "Review"] as const;
export const REVIEW_STEP = STEPS.length - 1;

export const defaultValues: Partial<FormValues> = {
  units: "metric",
  workoutMinutes: 0,
  workoutIntensity: "moderate",
  resistanceDays: 0,
  cardioDays: 0,
  targetWeight: null,
  monthlyChange: null,
  trainingExperience: null,
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function profileToValues(p: Profile): Partial<FormValues> {
  const units = p.units;
  const height = p.heightCm !== null ? cmToFtIn(p.heightCm) : null;
  return {
    ...defaultValues,
    units,
    age: p.age ?? undefined,
    sex: p.sex ?? undefined,
    heightCm: p.heightCm !== null ? Math.round(p.heightCm) : undefined,
    heightFt: height?.ft,
    heightIn: height?.inch,
    weight: p.currentWeightKg !== null ? toDisplayWeight(p.currentWeightKg, units) : undefined,
    goal: p.goal ?? undefined,
    dailyActivity: p.activity?.dailyActivity,
    workoutMinutes: p.activity?.workoutMinutes ?? 0,
    workoutIntensity: p.activity?.workoutIntensity ?? "moderate",
    resistanceDays: p.activity?.resistanceDaysPerWeek ?? 0,
    cardioDays: p.activity?.cardioDaysPerWeek ?? 0,
    targetWeight: p.targetWeightKg !== null ? toDisplayWeight(p.targetWeightKg, units) : null,
    monthlyChange: p.monthlyChangeKg !== null ? toDisplayWeight(p.monthlyChangeKg, units) : null,
    trainingExperience: p.trainingExperience,
  };
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Values that need converting when the user flips between metric and imperial. */
export function convertUnits(v: Partial<FormValues>, next: UnitSystem): Partial<FormValues> {
  const from = v.units ?? "metric";
  if (from === next) return {};
  const w = (n: number | null | undefined) => (finite(n) ? toDisplayWeight(fromDisplayWeight(n, from), next) : (n ?? null));
  const out: Partial<FormValues> = { units: next, targetWeight: w(v.targetWeight), monthlyChange: w(v.monthlyChange) };
  if (finite(v.weight)) out.weight = w(v.weight) ?? undefined;
  if (next === "imperial" && finite(v.heightCm)) {
    const { ft, inch } = cmToFtIn(v.heightCm);
    out.heightFt = ft;
    out.heightIn = inch;
  }
  if (next === "metric" && finite(v.heightFt)) out.heightCm = Math.round(ftInToCm(v.heightFt, finite(v.heightIn) ? v.heightIn : 0));
  return out;
}

export const bodyInMetric = (v: Partial<FormValues>): { weightKg: number; heightCm: number } | null => {
  const units = v.units ?? "metric";
  if (!finite(v.weight)) return null;
  const heightCm = units === "metric" ? v.heightCm : finite(v.heightFt) ? ftInToCm(v.heightFt, finite(v.heightIn) ? v.heightIn : 0) : undefined;
  if (!finite(heightCm)) return null;
  return { weightKg: fromDisplayWeight(v.weight, units), heightCm };
};

export function toPayload(v: Partial<FormValues>, timezone: string): OnboardingPayload | null {
  const body = bodyInMetric(v);
  if (!body) return null;
  const units = v.units ?? "metric";
  const kg = (n: number | null | undefined) => (finite(n) ? round1(fromDisplayWeight(n, units)) : null);
  const parsed = onboardingPayloadSchema.safeParse({
    age: v.age,
    sex: v.sex,
    heightCm: round1(body.heightCm),
    weightKg: round1(body.weightKg),
    units,
    timezone,
    goal: v.goal,
    activity: {
      dailyActivity: v.dailyActivity,
      workoutMinutes: v.workoutMinutes,
      workoutIntensity: v.workoutIntensity,
      resistanceDaysPerWeek: v.resistanceDays,
      cardioDaysPerWeek: v.cardioDays,
    },
    targetWeightKg: kg(v.targetWeight),
    monthlyChangeKg: kg(v.monthlyChange),
    trainingExperience: v.goal && buildsMuscle(v.goal) ? (v.trainingExperience ?? null) : null,
  });
  return parsed.success ? parsed.data : null;
}

/* ---------- per-step validation (kept out of a resolver so cross-field rules always run) ---------- */

const num = (what: string) => z.number({ required_error: `Enter ${what}.`, invalid_type_error: `Enter ${what}.` });
const weightRange = (u: UnitSystem) => (u === "metric" ? { min: 30, max: 300 } : { min: 66, max: 660 });

const aboutSchema = z.object({
  age: num("your age").int("Use whole years.").min(18, "You must be 18 or older.").max(100, "Check your age."),
  sex: sexSchema.or(z.undefined()).refine((s) => s !== undefined, "Choose an option."),
});

export type StepErrors = Partial<Record<keyof FormValues, string>>;

export function validateStep(step: number, v: Partial<FormValues>): StepErrors {
  const errors: StepErrors = {};
  const collect = (r: z.SafeParseReturnType<unknown, unknown>) => {
    if (r.success) return;
    for (const issue of r.error.issues) {
      const key = String(issue.path[0]) as keyof FormValues;
      errors[key] ??= issue.message;
    }
  };
  const units = v.units ?? "metric";
  const { min, max } = weightRange(units);

  if (step === 0) {
    collect(aboutSchema.safeParse(v));
    collect(z.object({ weight: num("your weight").min(min, "Check your weight.").max(max, "Check your weight.") }).safeParse(v));
    collect(
      units === "metric"
        ? z.object({ heightCm: num("your height").min(100, "Check your height.").max(250, "Check your height.") }).safeParse(v)
        : z
            .object({
              heightFt: num("feet").int("Whole feet only.").min(3, "Check your height.").max(8, "Check your height."),
              heightIn: num("inches").min(0, "Use 0 to 11.").max(11, "Use 0 to 11."),
            })
            .safeParse(v),
    );
  }
  if (step === 1) collect(z.object({ goal: goalSchema.or(z.undefined()).refine((g) => g !== undefined, "Choose a goal to continue.") }).safeParse(v));
  if (step === 2) {
    collect(z.object({ dailyActivity: dailyActivitySchema.or(z.undefined()).refine((a) => a !== undefined, "Choose the closest match.") }).safeParse(v));
    collect(z.object({ workoutMinutes: num("minutes").int("Whole minutes.").min(0, "Use 0 or more.").max(300, "That's over 5 hours. Check it.") }).safeParse(v));
    collect(z.object({ resistanceDays: num("days").int().min(0).max(7), cardioDays: num("days").int().min(0).max(7) }).safeParse(v));
  }
  if (step === 3) {
    if (finite(v.targetWeight)) {
      collect(z.object({ targetWeight: z.number().min(min, "Check your target.").max(max, "Check your target.") }).safeParse(v));
      const body = bodyInMetric(v);
      if (!errors.targetWeight && body && v.goal) {
        const check = targetWeightCheck(v.goal, body.weightKg, fromDisplayWeight(v.targetWeight, units), body.heightCm);
        if (check?.level === "error") errors.targetWeight = check.message;
      }
    }
    if (finite(v.monthlyChange)) collect(z.object({ monthlyChange: z.number().min(0, "Use 0 or more.").max(units === "metric" ? 8 : 18, "That is too large for a month.") }).safeParse(v));
    if (v.trainingExperience) collect(experienceSchema.safeParse(v.trainingExperience));
  }
  return errors;
}
