"use client";

import { useMutation, useQuery, useQueryClient, keepPreviousData, type QueryClient } from "@tanstack/react-query";
import { aiApi, calculationsApi, foodApi, mealsApi, onboardingApi, plansApi, profileApi, progressApi } from "./endpoints";
import type { DailyLog, FoodEntryInput, MealType, OnboardingPayload, Plan, PlannedMeal, ProfilePatch, Range } from "./schemas";

export const qk = {
  profile: ["profile"] as const,
  day: (date: string) => ["meals", date] as const,
  search: (q: string) => ["food", "search", q] as const,
  plan: (from: string, to: string) => ["plans", from, to] as const,
  progress: (range: Range) => ["progress", range] as const,
  chat: ["ai", "chat"] as const,
};

/* ---------- profile / onboarding ---------- */

export const useProfile = () => useQuery({ queryKey: qk.profile, queryFn: ({ signal }) => profileApi.get(signal), staleTime: 5 * 60_000 });

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => profileApi.update(patch),
    onSuccess: (profile) => qc.setQueryData(qk.profile, profile),
  });
}

/** Silent: used for background timezone sync; failure must not toast. */
export function useSyncTimeZone() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (timezone: string) => profileApi.update({ timezone }),
    onSuccess: (profile) => qc.setQueryData(qk.profile, profile),
    meta: { silent: true },
  });
}

export function useCompleteOnboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: OnboardingPayload) => onboardingApi.complete(payload),
    onSuccess: (profile) => qc.setQueryData(qk.profile, profile),
  });
}

export const useDeleteAccount = () => useMutation({ mutationFn: () => profileApi.remove() });

/** Live preview of targets. `payload` null disables the query. Errors render inline, not as toasts. */
export const useCalculation = (payload: OnboardingPayload | null) =>
  useQuery({
    queryKey: ["calculation", payload],
    queryFn: ({ signal }) => calculationsApi.calculate(payload as OnboardingPayload, signal),
    enabled: payload !== null,
    staleTime: Infinity,
  });

/* ---------- food diary ---------- */

const patchLogs = (qc: QueryClient, fn: (log: DailyLog) => DailyLog) =>
  qc.setQueriesData<DailyLog>({ queryKey: ["meals"] }, (old) => (old ? fn(old) : old));

const refreshIntake = (qc: QueryClient) => {
  qc.invalidateQueries({ queryKey: ["meals"] });
  qc.invalidateQueries({ queryKey: ["progress"] });
};

export const useDailyLog = (date: string) =>
  useQuery({ queryKey: qk.day(date), queryFn: ({ signal }) => mealsApi.day(date, signal), staleTime: 15_000 });

export function useCreateEntries() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entries: FoodEntryInput[]) => foodApi.create(entries),
    onSuccess: ({ entries }) => {
      // Totals update instantly from the response; the invalidation then confirms against the server.
      patchLogs(qc, (log) => ({ ...log, entries: [...log.entries, ...entries.filter((e) => e.date === log.date)] }));
      refreshIntake(qc);
    },
  });
}

export function useUpdateEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<FoodEntryInput> }) => foodApi.update(id, patch),
    onSuccess: (entry) => {
      patchLogs(qc, (log) => ({ ...log, entries: log.entries.map((e) => (e.id === entry.id ? entry : e)) }));
      refreshIntake(qc);
    },
  });
}

export function useDeleteEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => foodApi.remove(id).then(() => id),
    onSuccess: (id) => {
      patchLogs(qc, (log) => ({ ...log, entries: log.entries.filter((e) => e.id !== id) }));
      refreshIntake(qc);
    },
  });
}

export const useFoodSearch = (q: string) =>
  useQuery({
    queryKey: qk.search(q),
    queryFn: ({ signal }) => foodApi.search(q, signal),
    enabled: q.trim().length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });

export const useParseFood = () => useMutation({ mutationFn: (text: string) => foodApi.parseText(text) });

export const useScanFood = () =>
  useMutation({ mutationFn: ({ file, onProgress }: { file: File; onProgress: (p: number) => void }) => foodApi.scan(file, onProgress) });

/* ---------- planner ---------- */

export const usePlan = (from: string, to: string) =>
  useQuery({ queryKey: qk.plan(from, to), queryFn: ({ signal }) => plansApi.get(from, to, signal), staleTime: 60_000 });

const patchMeal = (qc: QueryClient, meal: PlannedMeal) =>
  qc.setQueriesData<Plan>({ queryKey: ["plans"] }, (old) => old && { ...old, meals: old.meals.map((m) => (m.id === meal.id ? meal : m)) });

export function useGeneratePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => plansApi.generate(from, to),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["plans"] }),
  });
}

export function useRegenerateMeal() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (mealId: string) => plansApi.regenerateMeal(mealId), onSuccess: (meal) => patchMeal(qc, meal) });
}

export function useSetMealEaten() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ mealId, eaten }: { mealId: string; eaten: boolean }) => plansApi.updateMeal(mealId, { eaten }),
    onSuccess: (meal) => {
      patchMeal(qc, meal);
      refreshIntake(qc); // the server logs/unlogs the meal in the diary
    },
  });
}

export function useUpdatePlanItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ mealId, itemId, patch }: { mealId: string; itemId: string; patch: Parameters<typeof plansApi.updateItem>[2] }) =>
      plansApi.updateItem(mealId, itemId, patch),
    onSuccess: (meal) => {
      patchMeal(qc, meal);
      if (meal.eaten) refreshIntake(qc);
    },
  });
}

/* ---------- progress ---------- */

export const useProgress = (range: Range) =>
  useQuery({ queryKey: qk.progress(range), queryFn: ({ signal }) => progressApi.get(range, signal), staleTime: 30_000 });

export function useLogWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entry: { date: string; weightKg: number }) => progressApi.logWeight(entry),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["progress"] });
      qc.invalidateQueries({ queryKey: qk.profile });
    },
  });
}

/* ---------- AI ---------- */

export const useChatHistory = () => useQuery({ queryKey: qk.chat, queryFn: ({ signal }) => aiApi.history(signal), staleTime: 60_000 });

export function useSendChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ message, date }: { message: string; date: string }) => aiApi.send(message, date),
    onSuccess: ({ userMessage, assistantMessage }) =>
      qc.setQueryData(qk.chat, (old: { messages: unknown[] } | undefined) => ({ messages: [...(old?.messages ?? []), userMessage, assistantMessage] })),
    meta: { silent: true }, // the chat UI shows its own inline retry; never fabricate a reply
  });
}

export function useClearChat() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => aiApi.clear(), onSuccess: () => qc.setQueryData(qk.chat, { messages: [] }) });
}

export const useRecommend = () =>
  useMutation({ mutationFn: ({ date, mealType }: { date: string; mealType?: MealType }) => aiApi.recommend(date, mealType) });
