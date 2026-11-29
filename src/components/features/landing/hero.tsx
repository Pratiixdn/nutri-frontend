import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalorieRing } from "@/components/shared/calorie-ring";
import { Progress } from "@/components/ui/progress";

// Clearly labelled illustration. These are NOT real user numbers.
const EXAMPLE = {
  consumed: 1380,
  target: 2300,
  macros: [
    { label: "Protein", value: 92, target: 140, bar: "bg-protein" },
    { label: "Carbs", value: 168, target: 260, bar: "bg-carbs" },
    { label: "Fat", value: 44, target: 75, bar: "bg-fat" },
  ],
  meals: [
    { name: "Breakfast", detail: "Oats, banana, whey", kcal: 520 },
    { name: "Lunch", detail: "Chicken rice bowl", kcal: 860 },
  ],
};

function PreviewCard() {
  return (
    <figure className="relative">
      <div className="rounded-2xl border bg-card p-5 shadow-card sm:p-6" aria-label="Example dashboard">
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <CalorieRing consumed={EXAMPLE.consumed} target={EXAMPLE.target} size={168} stroke={13} />
          <div className="w-full space-y-3.5">
            {EXAMPLE.macros.map((m) => (
              <div key={m.label}>
                <div className="mb-1.5 flex justify-between text-sm">
                  <span className="text-muted-foreground">{m.label}</span>
                  <span className="tabular font-medium">
                    {m.value} / {m.target} g
                  </span>
                </div>
                <Progress value={m.value} max={m.target} label={m.label} barClassName={m.bar} />
              </div>
            ))}
          </div>
        </div>
        <ul className="mt-5 divide-y rounded-lg border">
          {EXAMPLE.meals.map((m) => (
            <li key={m.name} className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-medium">{m.name}</p>
                <p className="text-muted-foreground">{m.detail}</p>
              </div>
              <span className="tabular font-medium">{m.kcal} kcal</span>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">Illustrative example. Your numbers come from your own body data and goal.</figcaption>
    </figure>
  );
}

export function Hero() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-8 lg:pb-28 lg:pt-24">
      <div>
        <p className="mb-4 inline-flex rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground">Gain, lose, or build muscle</p>
        <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
          Nutrition targets that fit your body and your goal.
        </h1>
        <p className="mt-5 max-w-xl text-pretty text-lg text-muted-foreground">
          Tell us about your body, activity and target. Get a daily calorie and macro plan, log meals by search, text or photo, and watch the trend that
          actually matters.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href="/register">
              Start your journey <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/#features">Explore features</Link>
          </Button>
        </div>
      </div>
      <PreviewCard />
    </section>
  );
}
