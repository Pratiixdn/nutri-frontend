"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/states";
import { useProfile } from "@/lib/api/hooks";
import { useAuth } from "@/providers/auth-provider";
import { AppShell } from "./app-shell";
import { DayRollover } from "./day-rollover";

function ConfigProblem({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-xl font-semibold">Setup needed</h1>
      <p className="mt-2 text-muted-foreground">{message}</p>
      <p className="mt-2 text-sm text-muted-foreground">Copy .env.example to .env.local, fill it in, and restart the dev server.</p>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy aria-label="Loading">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

/** Blocks app routes until the profile loads, and sends first-time users to onboarding. */
export function AppGate({ children }: { children: React.ReactNode }) {
  const profile = useProfile();
  const { configError } = useAuth();
  const router = useRouter();
  const needsOnboarding = profile.data?.onboardingCompleted === false;

  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding, router]);

  if (configError) return <ConfigProblem message={configError} />;
  if (profile.isError && !profile.data) {
    return (
      <div className="mx-auto max-w-md py-24">
        <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
      </div>
    );
  }
  if (!profile.data || needsOnboarding) {
    return (
      <AppShell>
        <PageSkeleton />
      </AppShell>
    );
  }
  return (
    <AppShell>
      <DayRollover />
      {children}
    </AppShell>
  );
}
