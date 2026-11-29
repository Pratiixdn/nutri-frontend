import { Suspense } from "react";
import type { Metadata } from "next";
import { OnboardingView } from "@/components/features/onboarding/onboarding-view";

export const metadata: Metadata = { title: "Set up your plan" };

export default function OnboardingPage() {
  return (
    <Suspense>
      <OnboardingView />
    </Suspense>
  );
}
