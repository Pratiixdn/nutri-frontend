"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { Notice } from "@/components/features/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/states";
import { useDailyLog } from "@/lib/api/hooks";
import type { Calculation, OnboardingPayload } from "@/lib/api/schemas";
import { goalLabel, sumTotals } from "@/lib/nutrition";
import { formatHeight, formatWeight } from "@/lib/units";
import { useToday } from "@/hooks/use-today";

const activityLabel = { sedentary: "Mostly sitting", light: "Lightly active", moderate: "Moderately active", active: "Very active", very_active: "Extremely active" } as const;

function Summary({ title, step, onEdit, rows }: { title: string; step: number; onEdit: (s: number) => void; rows: [string, string][] }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-medium">{title}</h3>
          <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(step)} aria-label={`Edit ${title}`}>
            <Pencil /> Edit
          </Button>
        </div>
        <dl className="space-y-1 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="tabular mt-0.5 text-xl font-semibold">
        {value}
        <span className="text-sm font-normal text-muted-foreground"> {unit}</span>
      </p>
    </div>
  );
}

export function ReviewStep({ payload, calc, onEdit }: { payload: OnboardingPayload | null; calc: UseQueryResult<Calculation>; onEdit: (step: number) => void }) {
  const { today } = useToday();
  const log = useDailyLog(today);
  if (!payload) {
    return (
      <Notice tone="error">
        Some answers are missing or out of range.{" "}
        <button type="button" className="font-medium underline" onClick={() => onEdit(0)}>
          Go back to the start
        </button>
      </Notice>
    );
  }
  const u = payload.units;
  const eaten = log.data ? Math.round(sumTotals(log.data.entries).calories) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Summary
          title="About you"
          step={0}
          onEdit={onEdit}
          rows={[
            ["Age", String(payload.age)],
            ["Sex", payload.sex === "male" ? "Male" : "Female"],
            ["Height", formatHeight(payload.heightCm, u)],
            ["Weight", formatWeight(payload.weightKg, u)],
          ]}
        />
        <Summary
          title="Goal"
          step={1}
          onEdit={onEdit}
          rows={[
            ["Goal", goalLabel[payload.goal]],
            ["Target weight", payload.targetWeightKg !== null ? formatWeight(payload.targetWeightKg, u) : "Not set"],
            ["Monthly pace", payload.monthlyChangeKg !== null ? `${formatWeight(payload.monthlyChangeKg, u)}/mo` : "Default"],
          ]}
        />
        <Summary
          title="Activity"
          step={2}
          onEdit={onEdit}
          rows={[
            ["Daily", activityLabel[payload.activity.dailyActivity]],
            ["Workouts", `${payload.activity.workoutMinutes} min, ${payload.activity.workoutIntensity}`],
            ["Strength / cardio", `${payload.activity.resistanceDaysPerWeek} / ${payload.activity.cardioDaysPerWeek} days`],
          ]}
        />
      </div>

      {calc.isPending && <Skeleton className="h-72" />}
      {calc.isError && <ErrorState error={calc.error} onRetry={() => calc.refetch()} />}
      {calc.data && (
        <Card className="animate-fade-up">
          <CardContent className="space-y-5 p-5 sm:p-6">
            <div>
              <p className="text-sm text-muted-foreground">Recommended daily target</p>
              <p className="tabular mt-1 text-5xl font-semibold tracking-tight">
                {Math.round(calc.data.targetKcal).toLocaleString()}
                <span className="text-xl font-normal text-muted-foreground"> kcal</span>
              </p>
              {calc.data.expectedMonthlyChangeKg !== null && (
                <p className="mt-1 text-sm text-muted-foreground">Expected change: about {formatWeight(Math.abs(calc.data.expectedMonthlyChangeKg), u)} per month.</p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Protein" value={String(Math.round(calc.data.proteinG))} unit="g" />
              <Stat label="Carbs" value={String(Math.round(calc.data.carbsG))} unit="g" />
              <Stat label="Fat" value={String(Math.round(calc.data.fatG))} unit="g" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Estimated maintenance" value={Math.round(calc.data.maintenanceKcal).toLocaleString()} unit="kcal" />
              <Stat label="BMI" value={calc.data.bmi !== null ? calc.data.bmi.toFixed(1) : "n/a"} unit={calc.data.bmiCategory ?? ""} />
              <Stat label="Eaten so far today" value={eaten !== null ? eaten.toLocaleString() : "0"} unit="kcal" />
            </div>
            {calc.data.warnings.map((w) => (
              <Notice key={w} tone="error">
                {w}
              </Notice>
            ))}
          </CardContent>
        </Card>
      )}
      <Notice tone="info">
        These numbers are estimates based on what you entered. They are not a medical diagnosis or treatment. BMI does not account for muscle mass. If you have a health condition, are
        pregnant, or have a history of disordered eating, talk to a doctor or dietitian before changing how you eat.
      </Notice>
    </div>
  );
}
