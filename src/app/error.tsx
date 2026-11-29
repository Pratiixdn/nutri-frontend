"use client";

import { ErrorState } from "@/components/shared/states";

// Route-level error boundary: a crash in one page never blanks the whole app.
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-24">
      <ErrorState error={error} onRetry={reset} />
    </div>
  );
}
