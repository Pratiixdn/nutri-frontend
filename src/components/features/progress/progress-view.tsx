"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalorieBarChart, WeightTrendChart } from "@/components/features/progress/charts";
import { GoalProgress } from "@/components/features/progress/goal-progress";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { QueryBoundary } from "@/components/shared/states";
import { useLogWeight, useProfile, useProgress } from "@/lib/api/hooks";
import type { Range } from "@/lib/api/schemas";
import { hitRate, weeklyRate } from "@/lib/nutrition";
import { addDays, formatDateKey } from "@/lib/time";
import { formatWeight, fromDisplayWeight, toDisplayWeight, weightUnit, type UnitSystem } from "@/lib/units";
import { useToday } from "@/hooks/use-today";

const RANGES: { value: Range; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "all", label: "All" },
];

function WeightForm({ units, today }: { units: UnitSystem; today: string }) {
  const log = useLogWeight();
  const [value, setValue] = useState("");
  const [date, setDate] = useState(today);
  const n = Number(value);
  const lo = units === "metric" ? 20 : 45;
  const hi = units === "metric" ? 400 : 880;
  const valid = value !== "" && n >= lo && n <= hi && date <= today;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    try {
      await log.mutateAsync({ date, weightKg: fromDisplayWeight(n, units) });
    } catch {
      return; // error toast already shown
    }
    toast.success("Weight logged.");
    setValue("");
  };
  return (
    <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label={`Weight (${weightUnit(units)})`} htmlFor="w-value" error={value !== "" && !(n >= lo && n <= hi) ? `Enter ${lo}–${hi} ${weightUnit(units)}.` : undefined}>
        <Input id="w-value" type="number" inputMode="decimal" step="0.1" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <Field label="Date" htmlFor="w-date" error={date > today ? "Can't log a future date." : undefined}>
        <Input id="w-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />
      </Field>
      <Button type="submit" loading={log.isPending} disabled={!valid}>
        Log weight
      </Button>
    </form>
  );
}

export function ProgressView() {
  const { today } = useToday();
  const { data: profile } = useProfile();
  const [range, setRange] = useState<Range>("30d");
  const progress = useProgress(range);
  const units = profile?.units ?? "metric";
  const targets = profile?.targets ?? null;

  return (
    <>
      <PageHeader title="Progress" description="Trends matter more than any single day." actions={<Segmented legend="Date range" value={range} onChange={setRange} options={RANGES} />} />
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Log your weight</CardTitle>
          </CardHeader>
          <CardContent>
            <WeightForm units={units} today={today} />
          </CardContent>
        </Card>

        <QueryBoundary query={progress} skeleton={<div className="space-y-4" aria-busy><Skeleton className="h-28" /><Skeleton className="h-72" /><Skeleton className="h-72" /></div>}>
          {(p) => {
            const rate = weeklyRate(p.weights);
            const change = p.startingWeightKg !== null && p.currentWeightKg !== null ? p.currentWeightKg - p.startingWeightKg : null;
            const days = range === "all" ? p.daily.length : Number(range.replace("d", ""));
            const calorieDays = range === "all" || days > 31 ? null : Array.from({ length: days }, (_, i) => addDays(today, i - days + 1));
            const byDate = new Map(p.daily.map((d) => [d.date, d]));
            const chartDays = (calorieDays ?? p.daily.map((d) => d.date)).map((date) => ({ date, calories: byDate.get(date)?.calories ?? 0 }));
            const kcal = targets ? hitRate(p.daily.map((d) => d.calories), targets.targetKcal, 0.9, 1.1) : null;
            const protein = targets ? hitRate(p.daily.map((d) => d.proteinG), targets.proteinG, 0.9) : null;
            const stat = (label: string, value: string, sub?: string) => (
              <Card key={label}>
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="tabular mt-1 text-2xl font-semibold">{value}</p>
                  {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
                </CardContent>
              </Card>
            );
            return (
              <>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {stat("Start", p.startingWeightKg !== null ? formatWeight(p.startingWeightKg, units) : "–")}
                  {stat("Current", p.currentWeightKg !== null ? formatWeight(p.currentWeightKg, units) : "–")}
                  {stat("Target", p.targetWeightKg !== null ? formatWeight(p.targetWeightKg, units) : "–")}
                  {stat(
                    "Change",
                    change !== null ? `${change > 0 ? "+" : ""}${toDisplayWeight(change, units)} ${weightUnit(units)}` : "–",
                    rate !== null ? `${rate > 0 ? "+" : ""}${toDisplayWeight(rate, units)} ${weightUnit(units)} / week` : "Pace shows after a week of weigh-ins",
                  )}
                </div>
                <Card>
                  <CardHeader>
                    <CardTitle>Goal progress</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <GoalProgress startKg={p.startingWeightKg} currentKg={p.currentWeightKg} targetKg={p.targetWeightKg} units={units} />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Weight trend</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <WeightTrendChart weights={p.weights} targetKg={p.targetWeightKg} units={units} />
                  </CardContent>
                </Card>
                <div className="grid gap-4 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Calories per day</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <CalorieBarChart days={chartDays} target={targets?.targetKcal ?? null} />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle>Consistency</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      {kcal && protein && kcal.total > 0 ? (
                        <>
                          <p>
                            <span className="tabular text-2xl font-semibold">{kcal.pct}%</span> of logged days within 10% of your calorie target
                            <span className="text-muted-foreground"> ({kcal.hit} of {kcal.total})</span>
                          </p>
                          <p>
                            <span className="tabular text-2xl font-semibold">{protein.pct}%</span> of logged days reached 90% of your protein target
                            <span className="text-muted-foreground"> ({protein.hit} of {protein.total})</span>
                          </p>
                          <p className="text-xs text-muted-foreground">Only days with logged food are counted, from {formatDateKey(p.daily[0]?.date ?? today, { month: "short", day: "numeric" })}.</p>
                        </>
                      ) : (
                        <p className="text-muted-foreground">Log meals in this period to see how consistently you hit your targets.</p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </>
            );
          }}
        </QueryBoundary>
      </div>
    </>
  );
}
