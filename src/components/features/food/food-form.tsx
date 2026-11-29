"use client";

import { useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { mealLabel, mealTypeSchema, MEAL_TYPES, type FoodEntryInput, type FoodSource } from "@/lib/api/schemas";
import { scaleNutrition } from "@/lib/nutrition";

const num = (what: string) => z.number({ required_error: `Enter ${what}.`, invalid_type_error: `Enter ${what}.` });
const macro = (what: string) => num(what).min(0, "Can't be negative.").max(2000, "That seems too high.");

export const foodFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a food name.").max(120, "Keep it under 120 characters."),
  quantity: num("a quantity").positive("Must be more than 0.").max(1000, "That seems too high."),
  servingUnit: z.string().trim().min(1, "Enter a unit, like serving or cup.").max(30),
  weightG: z.number({ invalid_type_error: "Enter grams or leave blank." }).min(0).max(10000).nullable(),
  calories: num("calories").min(0, "Can't be negative.").max(10000, "That seems too high."),
  proteinG: macro("protein"),
  carbsG: macro("carbs"),
  fatG: macro("fat"),
  mealType: mealTypeSchema,
});
export type FoodFormValues = z.infer<typeof foodFormSchema>;

export const toEntryInput = (v: FoodFormValues, date: string, source: FoodSource): FoodEntryInput => ({ ...v, name: v.name.trim(), servingUnit: v.servingUnit.trim(), date, source });

const blankIsNull = { setValueAs: (v: unknown) => (v === "" || v == null ? null : Number(v)) };
const blankIsZero = { setValueAs: (v: unknown) => (v === "" || v == null ? 0 : Number(v)) };
const blankIsUndefined = { setValueAs: (v: unknown) => (v === "" || v == null ? undefined : Number(v)) };

interface Props {
  mode: "full" | "quick";
  initial: Partial<FoodFormValues> & Pick<FoodFormValues, "mealType">;
  submitLabel: string;
  pending?: boolean;
  /** Changing quantity rescales nutrition from the initial values. Only valid when `initial` is per-quantity data. */
  scaleWithQuantity?: boolean;
  onSubmit: (values: FoodFormValues) => void | Promise<void>;
}

export function FoodForm({ mode, initial, submitLabel, pending, scaleWithQuantity, onSubmit }: Props) {
  const base = useRef(initial);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FoodFormValues>({
    resolver: zodResolver(foodFormSchema),
    defaultValues: mode === "quick" ? { name: "Quick add", quantity: 1, servingUnit: "serving", weightG: null, proteinG: 0, carbsG: 0, fatG: 0, ...initial } : initial,
  });

  const rescale = (q: number) => {
    const b = base.current;
    if (!scaleWithQuantity || !(q > 0) || !b.quantity || b.calories === undefined) return;
    const f = q / b.quantity;
    const s = scaleNutrition({ calories: b.calories, proteinG: b.proteinG ?? 0, carbsG: b.carbsG ?? 0, fatG: b.fatG ?? 0 }, f);
    setValue("calories", s.calories);
    setValue("proteinG", s.proteinG);
    setValue("carbsG", s.carbsG);
    setValue("fatG", s.fatG);
    if (b.weightG) setValue("weightG", Math.round(b.weightG * f));
  };

  const err = (k: keyof FoodFormValues) => errors[k]?.message;
  const macros = (
    <div className="grid grid-cols-3 gap-3">
      <Field label="Protein (g)" htmlFor="proteinG" error={err("proteinG")}>
        <Input id="proteinG" type="number" inputMode="decimal" step="0.1" aria-invalid={!!errors.proteinG} {...register("proteinG", blankIsZero)} />
      </Field>
      <Field label="Carbs (g)" htmlFor="carbsG" error={err("carbsG")}>
        <Input id="carbsG" type="number" inputMode="decimal" step="0.1" aria-invalid={!!errors.carbsG} {...register("carbsG", blankIsZero)} />
      </Field>
      <Field label="Fat (g)" htmlFor="fatG" error={err("fatG")}>
        <Input id="fatG" type="number" inputMode="decimal" step="0.1" aria-invalid={!!errors.fatG} {...register("fatG", blankIsZero)} />
      </Field>
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <Field label={mode === "quick" ? "Label" : "Food name"} htmlFor="name" error={err("name")}>
        <Input id="name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} />
      </Field>

      {mode === "full" && (
        <div className="grid grid-cols-3 gap-3">
          <Field label="Quantity" htmlFor="quantity" error={err("quantity")}>
            <Input id="quantity" type="number" inputMode="decimal" step="any" aria-invalid={!!errors.quantity} {...register("quantity", { ...blankIsUndefined, onChange: (e) => rescale(Number(e.target.value)) })} />
          </Field>
          <Field label="Serving unit" htmlFor="servingUnit" error={err("servingUnit")}>
            <Input id="servingUnit" autoComplete="off" aria-invalid={!!errors.servingUnit} {...register("servingUnit")} />
          </Field>
          <Field label="Weight (g)" htmlFor="weightG" optional error={err("weightG")}>
            <Input id="weightG" type="number" inputMode="decimal" aria-invalid={!!errors.weightG} {...register("weightG", blankIsNull)} />
          </Field>
        </div>
      )}

      <Field label="Calories (kcal)" htmlFor="calories" error={err("calories")}>
        <Input id="calories" type="number" inputMode="numeric" aria-invalid={!!errors.calories} {...register("calories", blankIsUndefined)} />
      </Field>

      {mode === "full" ? (
        macros
      ) : (
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer text-sm font-medium">Add macros (optional)</summary>
          <div className="mt-3">{macros}</div>
        </details>
      )}

      <Field label="Meal" htmlFor="mealType">
        <Select id="mealType" {...register("mealType")}>
          {MEAL_TYPES.map((m) => (
            <option key={m} value={m}>
              {mealLabel[m]}
            </option>
          ))}
        </Select>
      </Field>

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
