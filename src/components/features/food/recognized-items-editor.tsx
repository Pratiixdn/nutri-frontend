"use client";

import { useState } from "react";
import { Plus, SearchX, Trash2 } from "lucide-react";
import { Notice } from "@/components/features/auth/auth-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/states";
import { mealLabel, MEAL_TYPES, type FoodEntryInput, type FoodSearchItem, type MealType, type RecognizedItem } from "@/lib/api/schemas";
import { scaleNutrition, sumTotals, type Totals } from "@/lib/nutrition";
import { FoodSearchPicker } from "./food-search-picker";

interface Row extends Totals {
  key: string;
  name: string;
  quantity: number;
  servingUnit: string;
  weightG: number | null;
  confidence: number | null;
  addedByUser: boolean;
  /** Original estimate. Portion edits scale from this so rounding never drifts. */
  base: Totals & { quantity: number; weightG: number | null };
}

let counter = 0;
const nextKey = () => `row-${++counter}`;

const fromRecognized = (i: RecognizedItem): Row => ({
  key: nextKey(),
  name: i.name,
  quantity: i.quantity,
  servingUnit: i.servingUnit,
  weightG: i.weightG,
  calories: i.calories,
  proteinG: i.proteinG,
  carbsG: i.carbsG,
  fatG: i.fatG,
  confidence: i.confidence,
  addedByUser: false,
  base: { quantity: i.quantity, weightG: i.weightG, calories: i.calories, proteinG: i.proteinG, carbsG: i.carbsG, fatG: i.fatG },
});

const fromSearch = (i: FoodSearchItem): Row => ({
  key: nextKey(),
  name: i.name,
  quantity: 1,
  servingUnit: i.servingUnit,
  weightG: i.servingWeightG,
  calories: i.calories,
  proteinG: i.proteinG,
  carbsG: i.carbsG,
  fatG: i.fatG,
  confidence: null,
  addedByUser: true,
  base: { quantity: 1, weightG: i.servingWeightG, calories: i.calories, proteinG: i.proteinG, carbsG: i.carbsG, fatG: i.fatG },
});

const withFactor = (row: Row, f: number): Row => ({
  ...row,
  ...scaleNutrition(row.base, f),
  quantity: Math.round(row.base.quantity * f * 100) / 100,
  weightG: row.base.weightG ? Math.round(row.base.weightG * f) : row.weightG,
});

function Confidence({ value, added }: { value: number | null; added: boolean }) {
  if (added) return <Badge tone="primary">Added by you</Badge>;
  if (value === null) return <Badge>Unverified estimate</Badge>;
  if (value >= 0.75) return <Badge tone="primary">Likely match ({Math.round(value * 100)}%)</Badge>;
  if (value >= 0.45) return <Badge tone="warning">Check this ({Math.round(value * 100)}%)</Badge>;
  return <Badge tone="danger">Unsure ({Math.round(value * 100)}%)</Badge>;
}

const numberValue = (n: number | null) => (n !== null && Number.isFinite(n) && n !== 0 ? n : "");

interface Props {
  initialItems: RecognizedItem[];
  notes?: string | null;
  source: "scan" | "text";
  date: string;
  defaultMeal: MealType;
  saving: boolean;
  onSave: (entries: FoodEntryInput[]) => void | Promise<void>;
  onDiscard: () => void;
  discardLabel: string;
}

/**
 * Review screen for AI results. Nothing is saved until the user confirms here, and every item can be
 * renamed, re-portioned, removed, or supplemented from the food database.
 */
export function RecognizedItemsEditor({ initialItems, notes, source, date, defaultMeal, saving, onSave, onDiscard, discardLabel }: Props) {
  const [rows, setRows] = useState<Row[]>(() => initialItems.map(fromRecognized));
  const [meal, setMeal] = useState<MealType>(defaultMeal);
  const [adding, setAdding] = useState(false);

  const update = (key: string, fn: (r: Row) => Row) => setRows((rs) => rs.map((r) => (r.key === key ? fn(r) : r)));
  const total = sumTotals(rows);
  const invalid = rows.length === 0 || rows.some((r) => !r.name.trim() || !(r.quantity > 0));

  const save = () =>
    onSave(
      rows.map((r) => ({
        date,
        mealType: meal,
        source,
        name: r.name.trim(),
        quantity: r.quantity,
        servingUnit: r.servingUnit,
        weightG: r.weightG,
        calories: r.calories,
        proteinG: r.proteinG,
        carbsG: r.carbsG,
        fatG: r.fatG,
      })),
    );

  return (
    <div className="space-y-4">
      <Notice tone="info">
        {source === "scan" ? "Photo estimates can misidentify food, and a picture can't show exact weight." : "These are estimates from your description."} Check each item and fix anything
        that looks off. Nothing is saved until you confirm.
      </Notice>
      {notes && <p className="text-sm text-muted-foreground">{notes}</p>}

      {rows.length === 0 && <EmptyState icon={SearchX} title="No items" description="Add what you ate from the food database, or start over." className="py-6" />}

      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.key} className="rounded-xl border bg-card p-4">
            <div className="mb-3 flex items-start justify-between gap-2">
              <Confidence value={r.confidence} added={r.addedByUser} />
              <Button variant="ghost" size="icon" className="-mr-2 -mt-1 size-8 text-muted-foreground hover:text-destructive" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label={`Remove ${r.name || "item"}`}>
                <Trash2 />
              </Button>
            </div>
            <Field label="Food" htmlFor={`${r.key}-name`}>
              <Input id={`${r.key}-name`} value={r.name} onChange={(e) => update(r.key, (x) => ({ ...x, name: e.target.value }))} />
            </Field>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Field label={`Amount (${r.servingUnit})`} htmlFor={`${r.key}-qty`}>
                <Input id={`${r.key}-qty`} type="number" inputMode="decimal" step="any" value={numberValue(r.quantity)} onChange={(e) => {
                  const q = Number(e.target.value);
                  update(r.key, (x) => (q > 0 && x.base.quantity > 0 ? withFactor(x, q / x.base.quantity) : { ...x, quantity: q }));
                }} />
              </Field>
              <Field label="Weight (g)" htmlFor={`${r.key}-w`} optional>
                <Input id={`${r.key}-w`} type="number" inputMode="decimal" value={numberValue(r.weightG)} onChange={(e) => {
                  const w = Number(e.target.value);
                  update(r.key, (x) => (w > 0 && x.base.weightG ? withFactor(x, w / x.base.weightG) : { ...x, weightG: e.target.value === "" ? null : w }));
                }} />
              </Field>
            </div>
            <p className="tabular mt-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{Math.round(r.calories)} kcal</span> · P {Math.round(r.proteinG)} · C {Math.round(r.carbsG)} · F {Math.round(r.fatG)} g
            </p>
          </li>
        ))}
      </ul>

      {adding ? (
        <div className="rounded-xl border p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium">Add a missing item</p>
            <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
              Close
            </Button>
          </div>
          <FoodSearchPicker
            autoFocus
            onSelect={(item) => {
              setRows((rs) => [...rs, fromSearch(item)]);
              setAdding(false);
            }}
          />
        </div>
      ) : (
        <Button variant="outline" className="w-full" onClick={() => setAdding(true)}>
          <Plus /> Add missing item
        </Button>
      )}

      <div className="rounded-xl bg-muted/60 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Total</span>
          <span className="tabular text-xl font-semibold">{Math.round(total.calories)} kcal</span>
        </div>
        <p className="tabular text-sm text-muted-foreground">
          P {Math.round(total.proteinG)} · C {Math.round(total.carbsG)} · F {Math.round(total.fatG)} g
        </p>
      </div>

      <Field label="Log to" htmlFor="recognized-meal">
        <Select id="recognized-meal" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>
          {MEAL_TYPES.map((m) => (
            <option key={m} value={m}>
              {mealLabel[m]}
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <Button variant="ghost" onClick={onDiscard} disabled={saving}>
          {discardLabel}
        </Button>
        <Button size="lg" onClick={save} loading={saving} disabled={invalid}>
          Add {rows.length} {rows.length === 1 ? "item" : "items"} to {mealLabel[meal]}
        </Button>
      </div>
    </div>
  );
}
