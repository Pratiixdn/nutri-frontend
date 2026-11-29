// Display-side nutrition helpers. Calorie and macro TARGETS come from the API (/calculations);
// nothing here decides what a user should eat.
import type { Goal, MealType } from "./api/schemas";
import { addDays, daysBetween } from "./time";

export type { Goal };

/** Sensible meal to pre-select for a local hour of the day. */
export const defaultMealFor = (hour: number): MealType =>
  hour < 11 ? "breakfast" : hour < 15 ? "lunch" : hour < 17 ? "snack" : hour < 21 ? "dinner" : "snack";

export interface Totals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export const ZERO_TOTALS: Totals = { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };

export const sumTotals = (items: Totals[]): Totals =>
  items.reduce(
    (acc, i) => ({
      calories: acc.calories + i.calories,
      proteinG: acc.proteinG + i.proteinG,
      carbsG: acc.carbsG + i.carbsG,
      fatG: acc.fatG + i.fatG,
    }),
    ZERO_TOTALS,
  );

export const goalLabel: Record<Goal, string> = {
  gain_weight: "Gain weight",
  lose_weight: "Lose weight",
  gain_weight_build_muscle: "Gain weight + build muscle",
  lose_weight_build_muscle: "Lose weight + build muscle",
};

export const isLossGoal = (g: Goal) => g === "lose_weight" || g === "lose_weight_build_muscle";
export const buildsMuscle = (g: Goal) => g === "gain_weight_build_muscle" || g === "lose_weight_build_muscle";

export const bmi = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

export const bmiCategory = (value: number) =>
  value < 18.5 ? "Underweight range" : value < 25 ? "Healthy range" : value < 30 ? "Overweight range" : "Obesity range";

export type PaceLevel = "ok" | "caution" | "aggressive";

// Weekly change as a share of body weight. Limits follow common sports-nutrition guidance
// (loss <= ~1%/wk; lean gain <= ~0.5%/wk). Warnings only: the user can still proceed.
const LIMITS: Record<Goal, { caution: number; aggressive: number }> = {
  lose_weight: { caution: 0.75, aggressive: 1 },
  lose_weight_build_muscle: { caution: 0.5, aggressive: 0.75 },
  gain_weight: { caution: 0.5, aggressive: 0.75 },
  gain_weight_build_muscle: { caution: 0.35, aggressive: 0.5 },
};

export function paceCheck(goal: Goal, weightKg: number, monthlyChangeKg: number): { level: PaceLevel; message: string; weeklyPct: number } {
  const weeklyPct = ((monthlyChangeKg / 4.345) / weightKg) * 100;
  const { caution, aggressive } = LIMITS[goal];
  const loss = isLossGoal(goal);
  if (weeklyPct > aggressive) {
    return {
      level: "aggressive",
      weeklyPct,
      message: loss
        ? "That pace is aggressive. Fast loss is hard to sustain and can cost muscle. A slower target is usually safer."
        : "That pace is aggressive. Gaining this fast tends to add mostly fat. A slower target usually builds better.",
    };
  }
  if (weeklyPct > caution) {
    return { level: "caution", weeklyPct, message: "That is on the fast side. It is doable, but expect it to be demanding." };
  }
  return { level: "ok", weeklyPct, message: "This pace is within a commonly recommended range." };
}

export function targetWeightCheck(
  goal: Goal,
  currentKg: number,
  targetKg: number,
  heightCm: number,
): { level: "error" | "warning"; message: string } | null {
  if (isLossGoal(goal) && targetKg >= currentKg) return { level: "error", message: "Target weight must be below your current weight for this goal." };
  if (!isLossGoal(goal) && targetKg <= currentKg) return { level: "error", message: "Target weight must be above your current weight for this goal." };
  if (bmi(targetKg, heightCm) < 18.5) {
    return { level: "warning", message: "This target is below the healthy BMI range. A doctor or dietitian can help you pick a safe one." };
  }
  return null;
}

export const scaleNutrition = <T extends Totals>(item: T, factor: number): T => ({
  ...item,
  calories: Math.round(item.calories * factor),
  proteinG: Math.round(item.proteinG * factor * 10) / 10,
  carbsG: Math.round(item.carbsG * factor * 10) / 10,
  fatG: Math.round(item.fatG * factor * 10) / 10,
});

export interface WeightPoint {
  date: string;
  weightKg: number;
}

/** 7-day trailing average so single-day water swings do not dominate the line. */
export function trendLine(points: WeightPoint[], windowDays = 7): (WeightPoint & { trendKg: number })[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((p, i) => {
    const from = addDays(p.date, -(windowDays - 1));
    const window = sorted.slice(0, i + 1).filter((q) => q.date >= from);
    const avg = window.reduce((s, q) => s + q.weightKg, 0) / window.length;
    return { ...p, trendKg: Math.round(avg * 100) / 100 };
  });
}

/** Least-squares slope in kg/week. Null until the data spans at least 7 days with 3+ points. */
export function weeklyRate(points: WeightPoint[]): number | null {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last || sorted.length < 3 || daysBetween(first.date, last.date) < 7) return null;
  const xs = sorted.map((p) => daysBetween(first.date, p.date));
  const ys = sorted.map((p) => p.weightKg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const num = xs.reduce((s, x, i) => s + (x - mx) * ((ys[i] ?? 0) - my), 0);
  const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  return den === 0 ? null : (num / den) * 7;
}

/** Share of logged days whose value lands within [min, max] x target. */
export function hitRate(values: number[], target: number, minRatio: number, maxRatio = Infinity) {
  if (target <= 0 || values.length === 0) return { hit: 0, total: values.length, pct: 0 };
  const hit = values.filter((v) => v >= target * minRatio && v <= target * maxRatio).length;
  return { hit, total: values.length, pct: Math.round((hit / values.length) * 100) };
}
