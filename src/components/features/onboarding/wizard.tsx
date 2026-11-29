"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { useCalculation, useCompleteOnboarding } from "@/lib/api/hooks";
import type { Profile } from "@/lib/api/schemas";
import { useTimeZone } from "@/hooks/use-today";
import { cn } from "@/lib/utils";
import { defaultValues, profileToValues, REVIEW_STEP, STEPS, toPayload, validateStep, type FormValues } from "./form";
import { ReviewStep } from "./review";
import { ActivityStep, AboutStep, GoalStep, TargetStep } from "./steps";

const copy = [
  ["Tell us about you", "We use these to estimate your BMI and how much energy your body needs each day."],
  ["What is your goal?", "Pick the closest match. You can change it later in Settings."],
  ["How active are you?", "Workout minutes alone don't capture your activity, so we ask a few quick questions."],
  ["Set your target", "Tell us where you want to get to, and how fast."],
  ["Review your plan", "Check your answers and your personalized targets."],
] as const;

export function OnboardingWizard({ profile, edit }: { profile: Profile; edit: boolean }) {
  const router = useRouter();
  const tz = useTimeZone();
  const [step, setStep] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const complete = useCompleteOnboarding();

  const form = useForm<FormValues>({
    defaultValues: profile.age !== null && profile.currentWeightKg !== null ? profileToValues(profile) : { ...defaultValues, units: profile.units },
  });

  // Payload is only built (and the calculation only requested) once the user reaches the review step.
  const payload = useMemo(() => (step === REVIEW_STEP ? toPayload(form.getValues(), tz) : null), [step, tz, form]);
  const calc = useCalculation(payload);

  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  const go = (target: number) => setStep(Math.max(0, Math.min(REVIEW_STEP, target)));

  const next = () => {
    form.clearErrors();
    const errors = validateStep(step, form.getValues());
    const keys = Object.keys(errors) as (keyof FormValues)[];
    if (keys.length) {
      keys.forEach((k) => form.setError(k, { type: "validate", message: errors[k] }));
      document.getElementById(String(keys[0]))?.focus();
      return;
    }
    go(step + 1);
  };

  const skipTarget = () => {
    form.setValue("targetWeight", null);
    form.setValue("monthlyChange", null);
    form.clearErrors();
    go(REVIEW_STEP);
  };

  const finish = async () => {
    if (!payload) return;
    try {
      await complete.mutateAsync(payload);
    } catch {
      return; // error toast already shown; stay on review so answers are kept
    }
    toast.success(edit ? "Plan updated." : "You're all set.");
    router.replace(edit ? "/settings" : "/dashboard");
  };

  const [title, description] = copy[step] ?? copy[0];
  const onReview = step === REVIEW_STEP;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo href={edit ? "/settings" : "/onboarding"} />
        {edit && (
          <Button asChild variant="ghost" size="sm">
            <Link href="/settings">Cancel</Link>
          </Button>
        )}
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-16 sm:px-6">
        <nav aria-label="Onboarding progress">
          <ol className="flex gap-1.5">
            {STEPS.map((label, i) => (
              <li key={label} aria-current={i === step ? "step" : undefined} className="flex-1">
                <div className={cn("h-1.5 rounded-full transition-colors duration-300", i <= step ? "bg-primary" : "bg-muted")} />
                <span className="sr-only">{label}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </p>
        </nav>

        <div key={step} className="animate-fade-up mt-6">
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1.5 text-muted-foreground">{description}</p>

          <form
            noValidate
            className="mt-8"
            onSubmit={(e) => {
              e.preventDefault();
              if (onReview) void finish();
              else next();
            }}
          >
            {step === 0 && <AboutStep form={form} />}
            {step === 1 && <GoalStep form={form} />}
            {step === 2 && <ActivityStep form={form} />}
            {step === 3 && <TargetStep form={form} />}
            {onReview && <ReviewStep payload={payload} calc={calc} onEdit={go} />}

            <div className="mt-10 flex items-center justify-between gap-3">
              <Button type="button" variant="ghost" onClick={() => go(step - 1)} className={cn(step === 0 && "invisible")}>
                <ArrowLeft /> Back
              </Button>
              <div className="flex items-center gap-2">
                {step === 3 && (
                  <Button type="button" variant="ghost" onClick={skipTarget}>
                    Skip
                  </Button>
                )}
                {onReview ? (
                  <Button type="submit" size="lg" loading={complete.isPending} disabled={!payload || !calc.data}>
                    <Check /> {edit ? "Save changes" : "Start tracking"}
                  </Button>
                ) : (
                  <Button type="submit" size="lg">
                    {step === 3 ? "Review" : "Continue"} <ArrowRight />
                  </Button>
                )}
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
