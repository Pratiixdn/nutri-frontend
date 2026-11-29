"use client";

import type { UseFormReturn } from "react-hook-form";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/features/auth/auth-card";
import type { DailyActivity, Experience, Goal, Intensity, Sex } from "@/lib/api/schemas";
import { bmi, bmiCategory, buildsMuscle, goalLabel, isLossGoal, paceCheck, targetWeightCheck } from "@/lib/nutrition";
import { fromDisplayWeight, weightUnit, type UnitSystem } from "@/lib/units";
import { cn } from "@/lib/utils";
import { bodyInMetric, convertUnits, type FormValues } from "./form";
import { GoalIllustration } from "./goal-illustration";
import { OptionGroup, type Option } from "./option-group";

export interface StepProps {
  form: UseFormReturn<FormValues>;
}

const asNumber = { setValueAs: (v: unknown) => (v === "" || v == null ? undefined : Number(v)) };
const asOptionalNumber = { setValueAs: (v: unknown) => (v === "" || v == null ? null : Number(v)) };
const days = Array.from({ length: 8 }, (_, i) => ({ value: i, label: String(i) }));

const describe = (id: string, error?: string) => (error ? `${id}-error` : undefined);

/* ---------- step 1 ---------- */

export function AboutStep({ form }: StepProps) {
  const { register, watch, setValue, formState } = form;
  const v = watch();
  const e = formState.errors;
  const units = v.units ?? "metric";
  const body = bodyInMetric(v);
  const bmiValue = body ? bmi(body.weightKg, body.heightCm) : null;

  return (
    <div className="space-y-6">
      <OptionGroup<UnitSystem>
        legend="Units"
        name="units"
        value={units}
        onChange={(next) => {
          const patch = convertUnits(form.getValues(), next);
          Object.entries(patch).forEach(([k, val]) => setValue(k as keyof FormValues, val as never, { shouldDirty: true }));
        }}
        options={[
          { value: "metric", label: "Metric (kg, cm)" },
          { value: "imperial", label: "Imperial (lb, ft)" },
        ]}
        columns="grid-cols-2"
        compact
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Age" htmlFor="age" error={e.age?.message as string | undefined}>
          <Input id="age" type="number" inputMode="numeric" min={18} max={100} aria-invalid={!!e.age} aria-describedby={describe("age", e.age?.message as string)} {...register("age", asNumber)} />
        </Field>
        <OptionGroup<Sex>
          legend="Sex used for metabolic calculations"
          name="sex"
          value={v.sex}
          onChange={(s) => setValue("sex", s, { shouldDirty: true })}
          options={[
            { value: "male", label: "Male" },
            { value: "female", label: "Female" },
          ]}
          columns="grid-cols-2"
          compact
          error={e.sex?.message as string | undefined}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {units === "metric" ? (
          <Field label="Height (cm)" htmlFor="heightCm" error={e.heightCm?.message as string | undefined}>
            <Input id="heightCm" type="number" inputMode="decimal" aria-invalid={!!e.heightCm} {...register("heightCm", asNumber)} />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Height (ft)" htmlFor="heightFt" error={e.heightFt?.message as string | undefined}>
              <Input id="heightFt" type="number" inputMode="numeric" aria-invalid={!!e.heightFt} {...register("heightFt", asNumber)} />
            </Field>
            <Field label="(in)" htmlFor="heightIn" error={e.heightIn?.message as string | undefined}>
              <Input id="heightIn" type="number" inputMode="numeric" aria-invalid={!!e.heightIn} {...register("heightIn", asNumber)} />
            </Field>
          </div>
        )}
        <Field label={`Weight (${weightUnit(units)})`} htmlFor="weight" error={e.weight?.message as string | undefined}>
          <Input id="weight" type="number" inputMode="decimal" step="0.1" aria-invalid={!!e.weight} {...register("weight", asNumber)} />
        </Field>
      </div>
      <div aria-live="polite" className="rounded-lg border bg-muted/50 p-4 text-sm">
        {bmiValue !== null && Number.isFinite(bmiValue) ? (
          <p>
            Your BMI is <span className="font-semibold">{bmiValue.toFixed(1)}</span> ({bmiCategory(bmiValue)}). We use this with your goal to work out how much to eat.
          </p>
        ) : (
          <p className="text-muted-foreground">Enter your height and weight to see your BMI. It is a rough screening number and does not account for muscle mass.</p>
        )}
      </div>
    </div>
  );
}

/* ---------- step 2 ---------- */

const goalCopy: Record<Goal, string> = {
  gain_weight: "Eat in a surplus to gain weight steadily.",
  lose_weight: "Eat in a deficit to lose weight at a sustainable pace.",
  gain_weight_build_muscle: "A lean surplus with high protein to gain weight as muscle.",
  lose_weight_build_muscle: "A modest deficit with high protein to lose fat and keep or build muscle.",
};

export function GoalStep({ form }: StepProps) {
  const goal = form.watch("goal");
  const goals = Object.keys(goalCopy) as Goal[];
  return (
    <OptionGroup<Goal>
      legend="What is your goal?"
      name="goal"
      hideLegend
      value={goal}
      onChange={(g) => form.setValue("goal", g, { shouldDirty: true })}
      columns="grid-cols-1 sm:grid-cols-2"
      error={form.formState.errors.goal?.message as string | undefined}
      options={goals.map((g) => ({ value: g, label: goalLabel[g], description: goalCopy[g], visual: <GoalIllustration goal={g} /> }))}
    />
  );
}

/* ---------- step 3 ---------- */

const activityOptions: Option<DailyActivity>[] = [
  { value: "sedentary", label: "Mostly sitting", description: "Desk job, little walking." },
  { value: "light", label: "Lightly active", description: "On your feet some of the day." },
  { value: "moderate", label: "Moderately active", description: "Regularly moving through the day." },
  { value: "active", label: "Very active", description: "Physical job or lots of walking." },
  { value: "very_active", label: "Extremely active", description: "Heavy labor or athlete-level load." },
];
const intensityOptions: Option<Intensity>[] = [
  { value: "low", label: "Easy", description: "You can chat comfortably." },
  { value: "moderate", label: "Moderate", description: "Breathing harder, short sentences." },
  { value: "high", label: "Hard", description: "Struggling to talk." },
];

export function DaysPicker({ form, name, legend }: StepProps & { name: "resistanceDays" | "cardioDays"; legend: string }) {
  return (
    <OptionGroup<number>
      legend={legend}
      name={name}
      value={form.watch(name)}
      onChange={(d) => form.setValue(name, d, { shouldDirty: true })}
      options={days}
      columns="grid-cols-8"
      compact
      error={form.formState.errors[name]?.message as string | undefined}
    />
  );
}

export function ActivityStep({ form }: StepProps) {
  const { watch, setValue, register, formState } = form;
  const v = watch();
  const e = formState.errors;
  const trainingDays = (v.resistanceDays ?? 0) + (v.cardioDays ?? 0);
  return (
    <div className="space-y-8">
      <OptionGroup<DailyActivity>
        legend="Daily physical activity (outside workouts)"
        name="dailyActivity"
        value={v.dailyActivity}
        onChange={(a) => setValue("dailyActivity", a, { shouldDirty: true })}
        options={activityOptions}
        error={e.dailyActivity?.message as string | undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Workout duration (minutes per session)" htmlFor="workoutMinutes" error={e.workoutMinutes?.message as string | undefined}>
          <Input id="workoutMinutes" type="number" inputMode="numeric" min={0} max={300} aria-invalid={!!e.workoutMinutes} {...register("workoutMinutes", asNumber)} />
        </Field>
      </div>
      <OptionGroup<Intensity>
        legend="Typical workout intensity"
        name="workoutIntensity"
        value={v.workoutIntensity}
        onChange={(i) => setValue("workoutIntensity", i, { shouldDirty: true })}
        options={intensityOptions}
        columns="grid-cols-1 sm:grid-cols-3"
      />
      <DaysPicker form={form} name="resistanceDays" legend="Resistance training days per week" />
      <DaysPicker form={form} name="cardioDays" legend="Cardio days per week" />
      {(v.workoutMinutes ?? 0) > 0 && trainingDays === 0 && (
        <Notice tone="info">You entered workout minutes but 0 training days. Set how many days per week you train so we count it.</Notice>
      )}
      {(v.workoutMinutes ?? 0) === 0 && trainingDays > 0 && <Notice tone="info">You have training days but 0 minutes per session. Add a duration so we count it.</Notice>}
    </div>
  );
}

/* ---------- step 4 ---------- */

const experienceOptions: Option<Experience>[] = [
  { value: "beginner", label: "Beginner", description: "Under 1 year of consistent training." },
  { value: "intermediate", label: "Intermediate", description: "1 to 3 years." },
  { value: "advanced", label: "Advanced", description: "3+ years of structured training." },
];

const levelTone = { ok: "success", caution: "info", aggressive: "error" } as const;

export function TargetStep({ form }: StepProps) {
  const { watch, setValue, register, formState } = form;
  const v = watch();
  const e = formState.errors;
  const goal = v.goal;
  const units = v.units ?? "metric";
  const unit = weightUnit(units);
  const loss = goal ? isLossGoal(goal) : false;
  const body = bodyInMetric(v);

  const targetKg = typeof v.targetWeight === "number" && Number.isFinite(v.targetWeight) ? fromDisplayWeight(v.targetWeight, units) : null;
  const targetCheck = goal && body && targetKg !== null ? targetWeightCheck(goal, body.weightKg, targetKg, body.heightCm) : null;
  const monthlyKg = typeof v.monthlyChange === "number" && Number.isFinite(v.monthlyChange) ? fromDisplayWeight(v.monthlyChange, units) : null;
  const pace = goal && body && monthlyKg !== null && monthlyKg > 0 ? paceCheck(goal, body.weightKg, monthlyKg) : null;
  const chips = units === "metric" ? [0.5, 1, 2, 3] : [1, 2, 4, 6];

  if (!goal) return null;
  return (
    <div className="space-y-8">
      <p className="text-muted-foreground">Everything on this step is optional. Skip anything you are unsure about and we will pick a sensible default.</p>
      <Field
        label={`Desired weight (${unit})`}
        htmlFor="targetWeight"
        optional
        error={e.targetWeight?.message as string | undefined}
        hint={!targetCheck ? `Where you would like to be. Currently ${body ? Math.round(v.weight ?? 0) : "?"} ${unit}.` : undefined}
      >
        <Input id="targetWeight" type="number" inputMode="decimal" step="0.1" aria-invalid={!!e.targetWeight} {...register("targetWeight", asOptionalNumber)} />
      </Field>
      {targetCheck?.level === "warning" && <Notice tone="error">{targetCheck.message}</Notice>}

      <div className="space-y-3">
        <Field label={`Desired monthly ${loss ? "loss" : "gain"} (${unit} per month)`} htmlFor="monthlyChange" optional error={e.monthlyChange?.message as string | undefined}>
          <Input id="monthlyChange" type="number" inputMode="decimal" step="0.1" aria-invalid={!!e.monthlyChange} {...register("monthlyChange", asOptionalNumber)} />
        </Field>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick pace choices">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setValue("monthlyChange", c, { shouldDirty: true })}
              className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-muted", v.monthlyChange === c && "border-primary bg-accent text-accent-foreground")}
            >
              {c} {unit}
            </button>
          ))}
        </div>
        {pace && (
          <Notice tone={levelTone[pace.level]}>
            {pace.message} <span className="opacity-75">(about {pace.weeklyPct.toFixed(2)}% of body weight per week)</span>
          </Notice>
        )}
      </div>

      {goal && buildsMuscle(goal) && (
        <>
          <OptionGroup<Experience>
            legend="Training experience"
            name="trainingExperience"
            optional
            value={v.trainingExperience}
            onChange={(x) => setValue("trainingExperience", x, { shouldDirty: true })}
            options={experienceOptions}
            columns="grid-cols-1 sm:grid-cols-3"
          />
          <DaysPicker form={form} name="resistanceDays" legend="Resistance training days per week (same as the activity step)" />
        </>
      )}
    </div>
  );
}
