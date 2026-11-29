import Link from "next/link";
import { ArrowRight, CalendarDays, Calculator, Dumbbell, ScanLine, Sparkles, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";

const features = [
  { icon: Calculator, title: "Personalized calorie calculator", body: "Targets built from your age, body, activity and goal, not a one-size-fits-all number." },
  { icon: ScanLine, title: "AI food scanner", body: "Snap a meal and get an estimate. You correct names and portions before anything is saved." },
  { icon: CalendarDays, title: "Smart meal planner", body: "Daily and weekly plans that follow your targets, preferences and allergies. Swap or regenerate any meal." },
  { icon: Dumbbell, title: "Muscle-building nutrition", body: "Protein and calorie guidance that accounts for resistance training and experience." },
  { icon: TrendingUp, title: "Weight progress tracking", body: "Smoothed trends instead of daily noise, so one salty meal does not ruin your week." },
  { icon: Sparkles, title: "AI nutrition assistant", body: "Ask what to eat with your remaining calories or how to hit your protein. Answers use your own data." },
];

const steps = [
  ["Create account", "Sign up with email or Google."],
  ["Enter body information", "Age, sex, height and weight, in metric or imperial."],
  ["Choose your goal", "Gain, lose, or change your body composition."],
  ["Get personalized targets", "Calories and macros, with how they were estimated."],
  ["Track meals and progress", "Log food, review trends, adjust as you go."],
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 border-t bg-muted/40 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">Everything you need, nothing you have to decode.</h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <div key={title} className="bg-card p-6">
              <Icon className="mb-4 size-5 text-primary" aria-hidden />
              <h3 className="font-medium">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
        <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
          {steps.map(([title, body], i) => (
            <li key={title}>
              <span className="tabular mb-3 grid size-9 place-items-center rounded-full border text-sm font-medium text-primary">{i + 1}</span>
              <h3 className="font-medium">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function About() {
  return (
    <section id="about" className="scroll-mt-20 border-t py-20">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:px-8">
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Honest about what it can and can&apos;t do.</h2>
        <dl className="space-y-6">
          {[
            ["Estimates, not diagnoses", `${brand.name} calculates targets from the information you give it. It is not medical advice. If you have a health condition, talk to a doctor or dietitian first.`],
            ["AI can be wrong", "Photo and text recognition can misidentify food, and a picture cannot reveal exact weight. Everything is shown to you for correction and nothing is saved until you confirm."],
            ["Built for adults", "The app is designed for people 18 and over."],
          ].map(([t, d]) => (
            <div key={t}>
              <dt className="font-medium">{t}</dt>
              <dd className="mt-1 text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export function CtaSection() {
  return (
    <section className="px-4 pb-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
        <h2 className="mx-auto max-w-xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl">Ready for targets that actually fit you?</h2>
        <p className="mx-auto mt-3 max-w-lg opacity-90">Set up takes a couple of minutes. You can change any answer later.</p>
        <Button asChild size="lg" variant="secondary" className="mt-8 text-foreground">
          <Link href="/register">
            Start your journey <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}
