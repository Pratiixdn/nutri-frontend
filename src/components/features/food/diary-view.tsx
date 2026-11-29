"use client";

import { useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { QueryBoundary } from "@/components/shared/states";
import { useCreateEntries, useDailyLog, useDeleteEntry, useProfile, useUpdateEntry } from "@/lib/api/hooks";
import { MEAL_TYPES, type FoodEntry, type MealType } from "@/lib/api/schemas";
import { defaultMealFor, sumTotals } from "@/lib/nutrition";
import { addDays, formatDateKey, hourIn } from "@/lib/time";
import { useToday } from "@/hooks/use-today";
import { AddFoodDialog } from "./add-food-dialog";
import { FoodForm } from "./food-form";
import { MealSection } from "./meal-section";

const r = (n: number) => Math.round(n).toLocaleString();

function EditEntryDialog({ entry, onClose }: { entry: FoodEntry | null; onClose: () => void }) {
  const update = useUpdateEntry();
  return (
    <Dialog open={entry !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit entry</DialogTitle>
        </DialogHeader>
        {entry && (
          <FoodForm
            mode="full"
            scaleWithQuantity
            submitLabel="Save changes"
            pending={update.isPending}
            initial={entry}
            onSubmit={async (v) => {
              try {
                await update.mutateAsync({ id: entry.id, patch: { ...v, name: v.name.trim() } });
              } catch {
                return; // error toast already shown; keep the dialog open
              }
              toast.success("Entry updated.");
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DiaryView() {
  const { today, tz } = useToday();
  const { data: profile } = useProfile();
  const [picked, setPicked] = useState<string | null>(null); // null = follow today, even across midnight
  const date = picked ?? today;
  const isToday = date === today;
  const log = useDailyLog(date);
  const create = useCreateEntries();
  const remove = useDeleteEntry();
  const [add, setAdd] = useState<{ open: boolean; meal: MealType }>({ open: false, meal: "breakfast" });
  const [editing, setEditing] = useState<FoodEntry | null>(null);
  const targets = profile?.targets ?? null;

  const openAdd = (meal?: MealType) => setAdd({ open: true, meal: meal ?? defaultMealFor(hourIn(tz)) });
  const go = (delta: number) => {
    const next = addDays(date, delta);
    setPicked(next >= today ? null : next);
  };

  const onDelete = async (entry: FoodEntry) => {
    try {
      await remove.mutateAsync(entry.id);
    } catch {
      return; // error toast already shown by the mutation cache
    }
    const { id: _id, ...input } = entry;
    toast(`Removed ${entry.name}`, { action: { label: "Undo", onClick: () => create.mutate([input]) } });
  };

  return (
    <>
      <PageHeader
        title="Food diary"
        description={isToday ? "Today" : formatDateKey(date, { weekday: "long", day: "numeric", month: "long" })}
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border bg-card">
              <Button variant="ghost" size="icon" onClick={() => go(-1)} aria-label="Previous day">
                <ChevronLeft />
              </Button>
              <span className="min-w-28 text-center text-sm font-medium">{formatDateKey(date, { month: "short", day: "numeric" })}</span>
              <Button variant="ghost" size="icon" onClick={() => go(1)} disabled={isToday} aria-label="Next day">
                <ChevronRight />
              </Button>
            </div>
            {!isToday && (
              <Button variant="outline" onClick={() => setPicked(null)}>
                Today
              </Button>
            )}
            <Button onClick={() => openAdd()}>
              <Plus /> Add food
            </Button>
          </div>
        }
      />

      <QueryBoundary
        query={log}
        skeleton={
          <div className="space-y-4" aria-busy>
            <Skeleton className="h-24" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        }
      >
        {({ entries }) => {
          const t = sumTotals(entries);
          return (
            <div className="space-y-4">
              <Card>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-baseline justify-between">
                    <p className="tabular text-2xl font-semibold">
                      {r(t.calories)}
                      <span className="text-base font-normal text-muted-foreground"> {targets ? `/ ${r(targets.targetKcal)} ` : ""}kcal</span>
                    </p>
                    <p className="tabular text-sm text-muted-foreground">
                      P {r(t.proteinG)} · C {r(t.carbsG)} · F {r(t.fatG)} g
                    </p>
                  </div>
                  {targets && <Progress value={t.calories} max={targets.targetKcal} label="Calories eaten" />}
                </CardContent>
              </Card>

              {entries.length === 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  <BookOpen className="size-5 shrink-0" aria-hidden />
                  Nothing logged for this day. Add food by search, a description, a photo, or a quick calorie entry.
                </div>
              )}

              {MEAL_TYPES.map((m) => (
                <MealSection key={m} mealType={m} entries={entries.filter((e) => e.mealType === m)} onAdd={openAdd} onEdit={setEditing} onDelete={onDelete} />
              ))}
            </div>
          );
        }}
      </QueryBoundary>

      <AddFoodDialog open={add.open} onOpenChange={(open) => setAdd((s) => ({ ...s, open }))} date={date} defaultMeal={add.meal} />
      <EditEntryDialog entry={editing} onClose={() => setEditing(null)} />
    </>
  );
}
