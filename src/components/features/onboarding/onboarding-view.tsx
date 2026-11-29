"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/states";
import { useProfile } from "@/lib/api/hooks";
import { OnboardingWizard } from "./wizard";

export function OnboardingView() {
  const profile = useProfile();
  const router = useRouter();
  const edit = useSearchParams().get("edit") === "1";
  const alreadyDone = profile.data?.onboardingCompleted === true && !edit;

  useEffect(() => {
    if (alreadyDone) router.replace("/dashboard");
  }, [alreadyDone, router]);

  if (profile.isError && !profile.data) {
    return (
      <div className="mx-auto max-w-md py-24">
        <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
      </div>
    );
  }
  if (!profile.data || alreadyDone) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-24">
        <Skeleton className="h-2" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  return <OnboardingWizard profile={profile.data} edit={edit} />;
}
