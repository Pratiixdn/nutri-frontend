// The only place that talks to the Cloudflare Worker. UI never calls fetch directly.
import type { z } from "zod";
import { getSupabase } from "@/lib/supabase/client";
import { detectTimeZone } from "@/lib/time";

export type ApiErrorKind = "network" | "timeout" | "auth" | "http" | "contract" | "config";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly kind: ApiErrorKind,
    readonly status = 0,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
  get retryable() {
    return this.kind === "network" || this.kind === "timeout" || this.status >= 500;
  }
}

export const errorMessage = (e: unknown): string =>
  e instanceof ApiError ? e.message : e instanceof Error && e.message ? e.message : "Something went wrong. Try again.";

// The effective timezone is sent on every call so the server buckets "today" the same way the UI does.
let timeZone = detectTimeZone();
export const setApiTimeZone = (tz: string) => {
  timeZone = tz;
};

const baseUrl = () => {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
  if (!base) throw new ApiError("NEXT_PUBLIC_API_BASE_URL is not set.", "config");
  return base;
};

async function accessToken(refresh = false): Promise<string | null> {
  const { auth } = getSupabase();
  if (refresh) return (await auth.refreshSession()).data.session?.access_token ?? null;
  return (await auth.getSession()).data.session?.access_token ?? null;
}

async function expireSession(): Promise<never> {
  try {
    await getSupabase().auth.signOut();
  } catch {
    // Already signed out locally; still redirect.
  }
  if (typeof window !== "undefined") window.location.assign("/login?reason=expired");
  throw new ApiError("Your session expired. Please sign in again.", "auth", 401);
}

interface RawRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: FormData | string | null;
  signal?: AbortSignal;
  timeoutMs: number;
  onProgress?: (percent: number) => void;
}
interface RawResponse {
  status: number;
  text: string;
}

const networkError = () => new ApiError("Can't reach the server. Check your connection and try again.", "network");
const timeoutError = () => new ApiError("The request took too long. Try again.", "timeout");

async function fetchTransport(r: RawRequest): Promise<RawResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), r.timeoutMs);
  r.signal?.addEventListener("abort", () => controller.abort(r.signal?.reason), { once: true });
  try {
    const res = await fetch(r.url, { method: r.method, headers: r.headers, body: r.body, signal: controller.signal });
    return { status: res.status, text: await res.text() };
  } catch (e) {
    if (controller.signal.reason === "timeout") throw timeoutError();
    if (r.signal?.aborted) throw e; // caller cancelled (e.g. TanStack Query); not an error to display
    throw networkError();
  } finally {
    clearTimeout(timer);
  }
}

// XHR only for uploads: fetch has no upload progress events.
const xhrTransport = (r: RawRequest): Promise<RawResponse> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(r.method, r.url);
    Object.entries(r.headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.timeout = r.timeoutMs;
    xhr.upload.onprogress = (e) => e.lengthComputable && r.onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => resolve({ status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => reject(networkError());
    xhr.ontimeout = () => reject(timeoutError());
    r.signal?.addEventListener("abort", () => {
      xhr.abort();
      reject(new DOMException("Aborted", "AbortError"));
    });
    xhr.send(r.body);
  });

const parseJson = (text: string): unknown => {
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const serverMessage = (json: unknown): { message?: string; code?: string } => {
  if (!json || typeof json !== "object") return {};
  const j = json as { message?: unknown; code?: unknown; error?: unknown };
  const nested = j.error && typeof j.error === "object" ? (j.error as { message?: unknown; code?: unknown }) : undefined;
  const message = [nested?.message, j.message, typeof j.error === "string" ? j.error : undefined].find((m) => typeof m === "string");
  const code = [nested?.code, j.code].find((c) => typeof c === "string");
  return { message: message as string | undefined, code: code as string | undefined };
};

const defaultStatusMessage = (status: number) =>
  status === 400 || status === 422
    ? "That request wasn't valid. Check your input and try again."
    : status === 403
      ? "You don't have access to that."
      : status === 404
        ? "We couldn't find that."
        : status === 429
          ? "Too many requests. Wait a moment and try again."
          : status >= 500
            ? "Something went wrong on our side. Try again shortly."
            : "The request failed.";

export interface RequestOptions<S extends z.ZodTypeAny> {
  schema: S;
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  /** Multipart upload; enables progress reporting. */
  formData?: FormData;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function api<S extends z.ZodTypeAny>(path: string, opts: RequestOptions<S>): Promise<z.output<S>> {
  const { schema, method = "GET", query, body, formData, onProgress, signal, timeoutMs = formData ? 90_000 : 30_000 } = opts;

  const qs = new URLSearchParams();
  Object.entries(query ?? {}).forEach(([k, v]) => v !== undefined && qs.set(k, String(v)));
  const url = `${baseUrl()}${path}${qs.size ? `?${qs}` : ""}`;

  const send = async (token: string) => {
    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      "X-Timezone": timeZone,
    };
    let payload: FormData | string | null = null;
    if (formData) payload = formData;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const raw: RawRequest = { url, method, headers, body: payload, signal, timeoutMs, onProgress };
    return formData ? xhrTransport(raw) : fetchTransport(raw);
  };

  let token = await accessToken();
  if (!token) return expireSession();
  let res = await send(token);

  if (res.status === 401) {
    token = await accessToken(true);
    if (!token) return expireSession();
    res = await send(token);
    if (res.status === 401) return expireSession();
  }

  const json = parseJson(res.text);
  if (res.status < 200 || res.status >= 300) {
    const { message, code } = serverMessage(json);
    throw new ApiError(message ?? defaultStatusMessage(res.status), "http", res.status, code);
  }

const unwrapped = json && typeof json === "object" && "data" in json ? (json as { data: unknown }).data : json;
const parsed = schema.safeParse(unwrapped);
  if (!parsed.success) {
    if (process.env.NODE_ENV !== "production") console.error(`[api] ${method} ${path} response mismatch`, parsed.error.issues);
    throw new ApiError("The server sent an unexpected response. Please try again or contact support.", "contract", res.status);
  }
  return parsed.data;
}
