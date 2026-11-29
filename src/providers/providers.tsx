"use client";

import { useState } from "react";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster, toast } from "sonner";
import { ApiError, errorMessage } from "@/lib/api/client";
import { AuthProvider } from "./auth-provider";

function makeQueryClient() {
  return new QueryClient({
    mutationCache: new MutationCache({
      // One place for mutation failure feedback. Opt out with meta: { silent: true }.
      onError: (error, _vars, _ctx, mutation) => {
        if (mutation.meta?.silent === true) return;
        if (error instanceof ApiError && error.kind === "auth") return; // redirecting to login
        toast.error(errorMessage(error));
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        retry: (count, error) => (error instanceof ApiError ? error.retryable && count < 2 : count < 1),
      },
    },
  });
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster position="top-center" theme={resolvedTheme === "dark" ? "dark" : "light"} closeButton />;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(makeQueryClient);
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={client}>
        <AuthProvider>{children}</AuthProvider>
        <ThemedToaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
