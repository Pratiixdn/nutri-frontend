"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BookOpen, Lightbulb } from "lucide-react";
import { Notice } from "@/components/features/auth/auth-card";
import { MealSection } from "@/components/features/food/meal-section";
import { CalorieBarChart, WeightTrendChart } from "@/components/features/progress/charts";
import { GoalProgress } from "@/components/features/progress/goal-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CalorieRing } from "@/components/shared/calorie-ring";
import { MacroCard } from "@/components/shared/macro-card";
import { EmptyState, QueryBoundary } from "@/components/shared/states";
import { useDailyLog, useProfile, useProgress, useRecommend } from "@/lib/api/hooks";
import { mealLabel, MEAL_TYPES } from "@/lib/api/schemas";
import { goalLabel, hitRate, sumTotals } from "@/lib/nutrition";
import { addDays, formatDateKey, greetingFor, lastNDays } from "@/lib/time";
import { formatWeight } from "@/lib/units";
import { useToday } from "@/hooks/use-today";

const r = (n: number) => Math.round(n).toLocaleString();

function Welcome() {
  const { data: profile } = useProfile();
  const { today, tz } = useToday();
  if (!profile) return null;
  const first = profile.displayName?.trim().split(/\s+/)[0];
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greetingFor(tz)}
          {first ? `, ${first}` : ""}
        </h1>
        <p className="mt-1 text-muted-foreground">{formatDateKey(today, { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {profile.goal && <Badge tone="primary">{goalLabel[profile.goal]}</Badge>}
        {profile.currentWeightKg !== null && <Badge>Weight {formatWeight(profile.currentWeightKg, profile.units)}</Badge>}
      </div>
    </div>
  );
}

function IntakeSection({ date }: { date: string }) {
  const { data: profile } = useProfile();
  const log = useDailyLog(date);
  const targets = profile?.targets ?? null;

  return (
    <QueryBoundary
      query={log}
      skeleton={
        <div className="grid gap-4 lg:grid-cols-3" aria-busy>
          <Skeleton className="h-72" />
          <Skeleton className="h-72 lg:col-span-2" />
        </div>
      }
    >
      {({ entries }) => {
        const t = sumTotals(entries);
        return (
          <>
            {!targets && (
              <div className="mb-4">
                <Notice tone="info">
                  Your daily targets are not set yet.{" "}
                  <Link href="/onboarding?edit=1" className="font-medium underline">
                    Finish setup
                  </Link>
                </Notice>
              </div>
            )}
            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Daily calories</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-5">
                  <CalorieRing consumed={t.calories} target={targets?.targetKcal ?? 0} />
                  <dl className="tabular grid w-full grid-cols-3 text-center text-sm">
                    {[
                      ["Target", targets ? r(targets.targetKcal) : "n/a"],
                      ["Eaten", r(t.calories)],
                      ["Remaining", targets ? r(Math.max(targets.targetKcal - t.calories, 0)) : "n/a"],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dd className="text-lg font-semibold">{v}</dd>
                        <dt className="text-muted-foreground">{k}</dt>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>
              <div className="grid grid-cols-2 gap-4 lg:col-span-2">
                <MacroCard label="Protein" tone="protein" consumed={t.proteinG} target={targets?.proteinG ?? 0} />
                <MacroCard label="Carbohydrates" tone="carbs" consumed={t.carbsG} target={targets?.carbsG ?? 0} />
                <MacroCard label="Fats" tone="fat" consumed={t.fatG} target={targets?.fatG ?? 0} />
                <MacroCard label="Calories" tone="kcal" unit="kcal" consumed={t.calories} target={targets?.targetKcal ?? 0} />
              </div>
            </div>

            <div className="mb-3 mt-8 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Today&apos;s meals</h2>
              <Button asChild variant="outline" size="sm">
                <Link href="/diary">
                  <BookOpen /> Open diary
                </Link>
              </Button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {MEAL_TYPES.map((m) => (
                <MealSection key={m} mealType={m} entries={entries.filter((e) => e.mealType === m)} />
              ))}
            </div>
          </>
        );
      }}
    </QueryBoundary>
  );
}

function ProgressSection({ today }: { today: string }) {
  const { data: profile } = useProfile();
  const progress = useProgress("30d");
  const targets = profile?.targets ?? null;
  const units = profile?.units ?? "metric";

  const week = useMemo(() => lastNDays(today, 7), [today]);
  const weekStart = week[0] ?? today;

  return (
    <QueryBoundary
      query={progress}
      skeleton={
        <div className="grid gap-4 md:grid-cols-2" aria-busy>
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      }
    >
      {(p) => {
        const byDate = new Map(p.daily.map((d) => [d.date, d]));
        const weekDays = week.map((date) => ({ date, calories: byDate.get(date)?.calories ?? 0 }));
        const weekLogged = p.daily.filter((d) => d.date >= weekStart && d.date <= today);
        const protein = hitRate(
          weekLogged.map((d) => d.proteinG),
          targets?.proteinG ?? 0,
          0.9,
        );
        return (
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Weekly calorie intake</CardTitle>
              </CardHeader>
              <CardContent>
                <CalorieBarChart days={weekDays} target={targets?.targetKcal ?? null} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Weekly weight trend</CardTitle>
              </CardHeader>
              <CardContent>
                <WeightTrendChart weights={p.weights.filter((w) => w.date >= addDays(today, -6))} targetKg={p.targetWeightKg} units={units} />
              </CardContent>
            </Card>
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle>Monthly weight trend</CardTitle>
              </CardHeader>
              <CardContent>
                <WeightTrendChart weights={p.weights} targetKg={p.targetWeightKg} units={units} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Protein consistency (7 days)</CardTitle>
              </CardHeader>
              <CardContent>
                {protein.total === 0 || !targets ? (
                  <p className="text-sm text-muted-foreground">Log a few days of food to see how consistently you hit your protein target.</p>
                ) : (
                  <>
                    <p className="tabular text-3xl font-semibold">
                      {protein.hit}
                      <span className="text-base font-normal text-muted-foreground"> of {protein.total} logged days</span>
                    </p>
                    <Progress className="mt-3" value={protein.hit} max={protein.total} label="Days protein target was reached" barClassName="bg-protein" />
                    <p className="mt-2 text-sm text-muted-foreground">Counts days at 90% of your target or more.</p>
                  </>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Goal progress</CardTitle>
              </CardHeader>
              <CardContent>
                <GoalProgress startKg={p.startingWeightKg} currentKg={p.currentWeightKg} targetKg={p.targetWeightKg} units={units} />
              </CardContent>
            </Card>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

function Suggestions({ date }: { date: string }) {
  const rec = useRecommend();
  return (
    <Card>
      <CardHeader>
        <CardTitle>What to eat next</CardTitle>
        <Button size="sm" variant="outline" loading={rec.isPending} onClick={() => rec.mutate({ date })}>
          <Lightbulb /> {rec.data ? "Refresh" : "Get ideas"}
        </Button>
      </CardHeader>
      <CardContent>
        {rec.data ? (
          rec.data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">No suggestions right now.</p>
          ) : (
            <ul className="divide-y">
              {rec.data.items.map((i) => (
                <li key={i.title} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">
                      {i.title}
                      {i.mealType && <span className="ml-2 text-xs font-normal text-muted-foreground">{mealLabel[i.mealType]}</span>}
                    </p>
                    <span className="tabular text-sm">{r(i.calories)} kcal</span>
                  </div>
                  {i.reason && <p className="text-sm text-muted-foreground">{i.reason}</p>}
                  <p className="tabular text-xs text-muted-foreground">
                    P {r(i.proteinG)} · C {r(i.carbsG)} · F {r(i.fatG)} g
                  </p>
                </li>
              ))}
            </ul>
          )
        ) : rec.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Couldn&apos;t load suggestions. Try again.
          </p>
        ) : (
          <EmptyState icon={Lightbulb} title="Ideas for your remaining intake" description="Suggestions use your targets and what you have eaten today." className="py-4" />
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardView() {
  const { today } = useToday();
  return (
    <div className="space-y-8">
      <div>
        <Welcome />
        <IntakeSection date={today} />
      </div>
      <section>
        <h2 className="mb-3 text-lg font-semibold">Progress</h2>
        <ProgressSection today={today} />
      </section>
      <Suggestions date={today} />
    </div>
  );
}
