"use client";

import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { defaultMealFor } from "@/lib/nutrition";
import { hourIn } from "@/lib/time";
import { useToday } from "@/hooks/use-today";
import { FoodScanner } from "./food-scanner";

export function ScannerView() {
  const router = useRouter();
  const { today, tz } = useToday();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="AI food scanner" description="Photograph a meal, then review and correct the estimate before it is saved." />
      <FoodScanner date={today} defaultMeal={defaultMealFor(hourIn(tz))} onDone={() => router.push("/diary")} />
    </div>
  );
}
