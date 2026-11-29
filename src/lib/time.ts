// All "what day is it" logic lives here so daily intake resets in the user's own timezone.
// Dates are exchanged with the API as local calendar keys: "YYYY-MM-DD".

export const detectTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

export const isValidTimeZone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function zonedParts(date: Date, tz: string) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(tz, f);
  }
  const get = (type: string) => f.formatToParts(date).find((p) => p.type === type)?.value ?? "0";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

/** Calendar date of `date` as seen in `tz`. */
export const dateKey = (date: Date, tz: string): string => {
  const p = zonedParts(date, tz);
  return `${p.year}-${p.month}-${p.day}`;
};

export const todayKey = (tz: string, now: Date = new Date()): string => dateKey(now, tz);

export const hourIn = (tz: string, now: Date = new Date()): number => zonedParts(now, tz).hour;

/** Milliseconds until the next local midnight in `tz` (always >= 1000). */
export const msUntilNextMidnight = (tz: string, now: Date = new Date()): number => {
  const p = zonedParts(now, tz);
  const ms = ((24 - p.hour) * 3600 - p.minute * 60 - p.second) * 1000 - now.getMilliseconds();
  return Math.max(ms, 1000);
};

const MS_DAY = 86_400_000;
const toUtc = (key: string) => Date.parse(`${key}T00:00:00Z`);

export const addDays = (key: string, n: number): string => new Date(toUtc(key) + n * MS_DAY).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string): number => Math.round((toUtc(to) - toUtc(from)) / MS_DAY);

/** `count` consecutive keys ending at `endKey`, oldest first. */
export const lastNDays = (endKey: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => addDays(endKey, i - (count - 1)));

/** Format a date key without any timezone shifting. */
export const formatDateKey = (key: string, opts: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat(undefined, { ...opts, timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));

export const greetingFor = (tz: string, now: Date = new Date()): string => {
  const h = zonedParts(now, tz).hour;
  if (h < 5) return "Good evening";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
};

export const formatTimeInZone = (iso: string, tz: string): string =>
  new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
