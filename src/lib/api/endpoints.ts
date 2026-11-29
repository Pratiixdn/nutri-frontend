// One function per endpoint. No React in here.
import { z } from "zod";
import { api } from "./client";
import * as s from "./schemas";

const noBody = z.unknown();
const id = encodeURIComponent;

export const profileApi = {
  get: (signal?: AbortSignal) => api("/api/v1/profile", { schema: s.profileSchema, signal }),
  update: (patch: s.ProfilePatch) => api("/api/v1/profile", { method: "PATCH", body: patch, schema: s.profileSchema }),
  /** Deletes all user data and the auth user (server-side, with privileged credentials). */
  remove: async () => {
    await api("/api/v1/profile", { method: "DELETE", schema: noBody });
  },
};

export const onboardingApi = {
  complete: (payload: s.OnboardingPayload) => api("/api/v1/onboarding", { method: "POST", body: payload, schema: s.profileSchema }),
};

export const calculationsApi = {
  calculate: (payload: s.OnboardingPayload, signal?: AbortSignal) =>
    api("/api/v1/calculations", { method: "POST", body: payload, schema: s.calculationSchema, signal }),
};

export const foodApi = {
  create: (entries: s.FoodEntryInput[]) => api("/api/v1/food", { method: "POST", body: { entries }, schema: s.createEntriesResponseSchema }),
  update: (entryId: string, patch: Partial<s.FoodEntryInput>) =>
    api(`/api/v1/food/${id(entryId)}`, { method: "PATCH", body: patch, schema: s.foodEntrySchema }),
  remove: async (entryId: string) => {
    await api(`/api/v1/food/${id(entryId)}`, { method: "DELETE", schema: noBody });
  },
  search: (q: string, signal?: AbortSignal) => api("/api/v1/food/search", { query: { q }, schema: s.foodSearchResponseSchema, signal }),
  /** Natural-language entry: "2 eggs and a slice of toast" -> estimated items to confirm. */
  parseText: (text: string) => api("/api/v1/food/search", { method: "POST", body: { text }, schema: s.recognitionResponseSchema }),
  scan: (file: File, onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    formData.append("image", file);
    return api("/api/v1/food/scan", { method: "POST", formData, onProgress, schema: s.recognitionResponseSchema });
  },
};

export const mealsApi = {
  day: (date: string, signal?: AbortSignal) => api("/api/v1/meals", { query: { date }, schema: s.dailyLogSchema, signal }),
};

export const plansApi = {
  get: (from: string, to: string, signal?: AbortSignal) => api("/api/v1/plans", { query: { from, to }, schema: s.planSchema, signal }),
  generate: (from: string, to: string) => api("/api/v1/plans", { method: "POST", body: { from, to }, schema: s.planSchema }),
  regenerateMeal: (mealId: string) => api(`/api/v1/plans/meals/${id(mealId)}/regenerate`, { method: "POST", schema: s.plannedMealSchema }),
  updateMeal: (mealId: string, patch: { eaten: boolean }) =>
    api(`/api/v1/plans/meals/${id(mealId)}`, { method: "PATCH", body: patch, schema: s.plannedMealSchema }),
  updateItem: (mealId: string, itemId: string, patch: { quantity?: number; weightG?: number; replaceWithFoodId?: string }) =>
    api(`/api/v1/plans/meals/${id(mealId)}/items/${id(itemId)}`, { method: "PATCH", body: patch, schema: s.plannedMealSchema }),
};

export const progressApi = {
  get: (range: s.Range, signal?: AbortSignal) => api("/api/v1/progress", { query: { range }, schema: s.progressSchema, signal }),
  logWeight: (entry: { date: string; weightKg: number }) =>
    api("/api/v1/progress/weight", { method: "POST", body: entry, schema: z.object({ date: s.dateKeySchema, weightKg: z.number() }) }),
};

export const aiApi = {
  history: (signal?: AbortSignal) => api("/api/v1/ai/chat", { schema: s.chatHistorySchema, signal }),
  send: (message: string, date: string) => api("/api/v1/ai/chat", { method: "POST", body: { message, date }, schema: s.chatReplySchema, timeoutMs: 60_000 }),
  clear: async () => {
    await api("/api/v1/ai/chat", { method: "DELETE", schema: noBody });
  },
  recommend: (date: string, mealType?: s.MealType) =>
    api("/api/v1/ai/recommendations", { query: { date, mealType }, schema: s.recommendationsSchema, timeoutMs: 60_000 }),
};
