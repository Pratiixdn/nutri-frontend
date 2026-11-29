"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/states";
import { useDebounced } from "@/hooks/use-debounced";
import { useFoodSearch } from "@/lib/api/hooks";
import type { FoodSearchItem } from "@/lib/api/schemas";

export function FoodSearchPicker({ onSelect, autoFocus }: { onSelect: (item: FoodSearchItem) => void; autoFocus?: boolean }) {
  const [q, setQ] = useState("");
  const term = useDebounced(q.trim(), 300);
  const search = useFoodSearch(term);
  const active = term.length >= 2;

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" className="pl-9" placeholder="Search foods, e.g. banana or oats" aria-label="Search foods" value={q} onChange={(e) => setQ(e.target.value)} autoFocus={autoFocus} />
      </div>
      <div aria-live="polite" className="mt-3">
        {!active && <p className="text-sm text-muted-foreground">Type at least 2 letters.</p>}
        {active && search.isError && <ErrorState error={search.error} onRetry={() => search.refetch()} className="py-6" />}
        {active && !search.isError && !search.data && (
          <div className="space-y-2" aria-busy>
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        )}
        {active && search.data?.items.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">No matches. Try a simpler name, or describe it in your own words.</p>}
        {active && search.data && search.data.items.length > 0 && (
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {search.data.items.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => onSelect(item)} className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left hover:bg-muted">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.brand ? `${item.brand} · ` : ""}per {item.servingUnit}
                      {item.servingWeightG ? ` (${Math.round(item.servingWeightG)} g)` : ""}
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-sm font-medium">{Math.round(item.calories)} kcal</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
