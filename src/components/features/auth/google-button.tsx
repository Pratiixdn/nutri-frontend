"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authErrorMessage, callbackUrl } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/client";

const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.100C12.400 13.600 17.700 9.500 24 9.500Z" />
    <path fill="#4285F4" d="M46.500 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.700c-.6 3-2.300 5.500-4.800 7.200l7.600 5.900c4.400-4.100 7-10.100 7-17.600Z" />
    <path fill="#FBBC05" d="M10.500 28.700A14.500 14.500 0 0 1 9.500 24c0-1.600.3-3.200.8-4.700l-7.900-6.100A24 24 0 0 0 0 24c0 3.900.9 7.500 2.600 10.800l7.900-6.100Z" />
    <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.600-5.900c-2.100 1.400-4.900 2.300-8.300 2.300-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48Z" />
  </svg>
);

export function GoogleButton({ next, onError }: { next: string; onError: (message: string) => void }) {
  const [loading, setLoading] = useState(false);
  const go = async () => {
    setLoading(true);
    try {
      const { error } = await getSupabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: callbackUrl(next) } });
      if (error) throw error;
      // On success the browser navigates away to Google.
    } catch (e) {
      onError(authErrorMessage(e as Error));
      setLoading(false);
    }
  };
  return (
    <Button type="button" variant="outline" size="lg" className="w-full" loading={loading} onClick={go}>
      {!loading && <GoogleG />}
      Continue with Google
    </Button>
  );
}

export const OrDivider = () => (
  <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
    <span className="h-px flex-1 bg-border" />
    or
    <span className="h-px flex-1 bg-border" />
  </div>
);
