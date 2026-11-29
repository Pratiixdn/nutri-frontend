"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, CalendarDays, Check, ChevronLeft, ChevronRight, Pencil, RefreshCw, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { FoodSearchPicker } from "@/components/features/food/food-search-picker";
import { portionLabel } from "@/components/features/food/meal-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, QueryBoundary } from "@/components/shared/states";
import { useGeneratePlan, usePlan, useProfile, useRegenerateMeal, useSetMealEaten, useUpdatePlanItem } from "@/lib/api/hooks";
import { mealLabel, MEAL_TYPES, type PlannedItem, type PlannedMeal } from "@/lib/api/schemas";
import { sumTotals } from "@/lib/nutrition";
import { addDays, formatDateKey } from "@/lib/time";
import { useToday } from "@/hooks/use-today";
import { cn } from "@/lib/utils";

const r = (n: number) => Math.round(n).toLocaleString();
const mealTotals = (m: PlannedMeal) => sumTotals(m.items);
const dayTotals = (meals: PlannedMeal[]) => sumTotals(meals.flatMap((m) => m.items));

type ItemAction = { mode: "portion" | "replace"; meal: PlannedMeal; item: PlannedItem };

function PlannedMealCard({ meal, onItem }: { meal: PlannedMeal; onItem: (a: ItemAction) => void }) {
  const regenerate = useRegenerateMeal();
  const eaten = useSetMealEaten();
  const t = mealTotals(meal);
  return (
    <Card className={cn(meal.eaten && "border-primary/40 bg-accent/30")}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="font-medium">{mealLabel[meal.mealType]}</h3>
          <p className="tabular text-sm text-muted-foreground">
            {r(t.calories)} kcal · P {r(t.proteinG)} · C {r(t.carbsG)} · F {r(t.fatG)} g
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" loading={regenerate.isPending} disabled={meal.eaten} onClick={() => regenerate.mutate(meal.id)} title={meal.eaten ? "Unmark as eaten to change this meal" : undefined}>
            {!regenerate.isPending && <RefreshCw />} Regenerate
          </Button>
          <Button variant={meal.eaten ? "default" : "outline"} size="sm" aria-pressed={meal.eaten} loading={eaten.isPending} onClick={() => eaten.mutate({ mealId: meal.id, eaten: !meal.eaten })}>
            {!eaten.isPending && <Check />} {meal.eaten ? "Eaten" : "Mark as eaten"}
          </Button>
        </div>
      </div>
      <ul className="divide-y border-t">
        {meal.items.map((item) => (
          <li key={item.id} className="flex items-center gap-2 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{item.name}</p>
              <p className="tabular truncate text-xs text-muted-foreground">
                {portionLabel(item)} · {r(item.calories)} kcal · P {r(item.proteinG)} C {r(item.carbsG)} F {r(item.fatG)}
              </p>
            </div>
            <Button variant="ghost" size="icon" className="size-8" disabled={meal.eaten} onClick={() => onItem({ mode: "portion", meal, item })} aria-label={`Edit portion of ${item.name}`}>
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon" className="size-8" disabled={meal.eaten} onClick={() => onItem({ mode: "replace", meal, item })} aria-label={`Replace ${item.name}`}>
              <ArrowLeftRight />
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ItemDialog({ action, onClose }: { action: ItemAction | null; onClose: () => void }) {
  const update = useUpdatePlanItem();
  const [qty, setQty] = useState("");
  const [seenId, setSeenId] = useState<string | null>(null);
  if (action && seenId !== action.item.id) {
    setSeenId(action.item.id);
    setQty(String(action.item.quantity));
  }
  const run = async (patch: Parameters<typeof update.mutateAsync>[0]["patch"]) => {
    if (!action) return;
    try {
      await update.mutateAsync({ mealId: action.meal.id, itemId: action.item.id, patch });
    } catch {
      return; // error toast already shown
    }
    toast.success("Meal updated.");
    onClose();
  };
  const q = Number(qty);
  return (
    <Dialog open={action !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {action && (
          <>
            <DialogHeader>
              <DialogTitle>{action.mode === "portion" ? "Edit portion" : "Replace food"}</DialogTitle>
              <DialogDescription>{action.item.name}</DialogDescription>
            </DialogHeader>
            {action.mode === "portion" ? (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (q > 0) void run({ quantity: q });
                }}
              >
                <Field label={`Amount (${action.item.servingUnit})`} htmlFor="plan-qty" error={q > 0 ? undefined : "Enter an amount above 0."}>
                  <Input id="plan-qty" type="number" inputMode="decimal" step="any" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
                </Field>
                <Button type="submit" size="lg" className="w-full" loading={update.isPending} disabled={!(q > 0)}>
                  Save portion
                </Button>
              </form>
            ) : (
              <FoodSearchPicker autoFocus onSelect={(food) => void run({ replaceWithFoodId: food.id })} />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PreferencesLine() {
  const { data: p } = useProfile();
  if (!p) return null;
  const chips = [...p.dietaryPreferences, ...p.allergies.map((a) => `No ${a.toLowerCase()}`), ...(p.budget ? [`${p.budget} budget`] : [])];
  return chips.length ? (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      Plans respect:
      {chips.map((c) => (
        <Badge key={c}>{c}</Badge>
      ))}
    </div>
  ) : (
    <p className="mb-4 text-sm text-muted-foreground">
      Plans use your calorie and macro targets.{" "}
      <Link href="/settings" className="font-medium text-primary hover:underline">
        Add dietary preferences, allergies or a budget
      </Link>{" "}
      to tailor them.
    </p>
  );
}

export function PlannerView() {
  const { today } = useToday();
  const { data: profile } = useProfile();
  const to = addDays(today, 6);
  const plan = usePlan(today, to);
  const generate = useGeneratePlan();
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState("day");
  const [action, setAction] = useState<ItemAction | null>(null);
  const date = picked && picked >= today && picked <= to ? picked : today;
  const targets = profile?.targets ?? null;

  const gen = (from: string, until: string) => generate.mutate({ from, to: until }, { onSuccess: () => toast.success("Plan ready.") });

  return (
    <>
      <PageHeader
        title="Meal planner"
        description="The next 7 days, built around your targets."
        actions={
          <Button variant="outline" loading={generate.isPending} onClick={() => gen(today, to)}>
            {!generate.isPending && <Wand2 />} {plan.data?.meals.length ? "Regenerate week" : "Generate plan"}
          </Button>
        }
      />
      <PreferencesLine />
      <QueryBoundary
        query={plan}
        skeleton={
          <div className="space-y-4" aria-busy>
            <Skeleton className="h-12" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        }
        isEmpty={(p) => p.meals.length === 0}
        empty={
          <EmptyState
            icon={CalendarDays}
            title="No plan yet"
            description="Generate meals for the next 7 days that fit your calorie and macro targets."
            action={
              <Button loading={generate.isPending} onClick={() => gen(today, to)}>
                <Wand2 /> Generate plan
              </Button>
            }
          />
        }
      >
        {({ meals }) => {
          const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
          const dayMeals = meals.filter((m) => m.date === date);
          const t = dayTotals(dayMeals);
          return (
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="max-w-xs">
                <TabsTrigger value="day">Day</TabsTrigger>
                <TabsTrigger value="week">Week</TabsTrigger>
              </TabsList>

              <TabsContent value="day" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center rounded-lg border bg-card">
                    <Button variant="ghost" size="icon" disabled={date === today} onClick={() => setPicked(addDays(date, -1))} aria-label="Previous day">
                      <ChevronLeft />
                    </Button>
                    <span className="min-w-36 text-center text-sm font-medium">{formatDateKey(date, { weekday: "long", month: "short", day: "numeric" })}</span>
                    <Button variant="ghost" size="icon" disabled={date === to} onClick={() => setPicked(addDays(date, 1))} aria-label="Next day">
                      <ChevronRight />
                    </Button>
                  </div>
                  <Button variant="ghost" size="sm" loading={generate.isPending} onClick={() => gen(date, date)}>
                    {!generate.isPending && <RefreshCw />} Regenerate this day
                  </Button>
                </div>

                {dayMeals.length > 0 && (
                  <Card>
                    <CardContent className="tabular flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 p-4">
                      <p className="text-2xl font-semibold">
                        {r(t.calories)}
                        <span className="text-base font-normal text-muted-foreground"> {targets ? `/ ${r(targets.targetKcal)} ` : ""}kcal planned</span>
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Protein {r(t.proteinG)}
                        {targets ? ` / ${r(targets.proteinG)}` : ""} g · Carbs {r(t.carbsG)}
                        {targets ? ` / ${r(targets.carbsG)}` : ""} g · Fat {r(t.fatG)}
                        {targets ? ` / ${r(targets.fatG)}` : ""} g
                      </p>
                    </CardContent>
                  </Card>
                )}

                {dayMeals.length === 0 ? (
                  <EmptyState icon={CalendarDays} title="Nothing planned for this day" action={<Button onClick={() => gen(date, date)}>Generate this day</Button>} />
                ) : (
                  MEAL_TYPES.flatMap((type) => dayMeals.filter((m) => m.mealType === type)).map((m) => <PlannedMealCard key={m.id} meal={m} onItem={setAction} />)
                )}
              </TabsContent>

              <TabsContent value="week">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {days.map((d) => {
                    const ms = meals.filter((m) => m.date === d);
                    const total = dayTotals(ms);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setPicked(d === today ? null : d);
                          setTab("day");
                        }}
                        className="rounded-xl border bg-card p-4 text-left shadow-card transition-colors hover:bg-muted"
                      >
                        <p className="text-sm font-medium">{d === today ? "Today" : formatDateKey(d, { weekday: "long" })}</p>
                        <p className="text-xs text-muted-foreground">{formatDateKey(d, { month: "short", day: "numeric" })}</p>
                        {ms.length ? (
                          <>
                            <p className="tabular mt-2 text-lg font-semibold">{r(total.calories)} kcal</p>
                            <p className="tabular text-xs text-muted-foreground">
                              P {r(total.proteinG)} · C {r(total.carbsG)} · F {r(total.fatG)} g
                            </p>
                            <p className="mt-2 text-xs text-muted-foreground">
                              {ms.filter((m) => m.eaten).length} of {ms.length} meals eaten
                            </p>
                          </>
                        ) : (
                          <p className="mt-2 text-sm text-muted-foreground">Not planned</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </TabsContent>
            </Tabs>
          );
        }}
      </QueryBoundary>
      <ItemDialog action={action} onClose={() => setAction(null)} />
    </>
  );
}
