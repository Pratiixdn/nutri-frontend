"use client";

import { useEffect, useMemo, useState } from "react";
import { useProfile } from "@/lib/api/hooks";
import { detectTimeZone, isValidTimeZone, msUntilNextMidnight, todayKey } from "@/lib/time";

/** Effective timezone: the device's by default, or the user's manual choice from Settings. */
export function useTimeZone(): string {
  const { data: profile } = useProfile();
  const device = useMemo(detectTimeZone, []);
  return profile && !profile.timezoneAuto && isValidTimeZone(profile.timezone) ? profile.timezone : device;
}

/**
 * Current calendar day in the user's timezone. Flips at local midnight (re-checked on focus,
 * so a sleeping laptop or a flight across zones still lands on the right day).
 */
export function useToday() {
  const tz = useTimeZone();
  const [today, setToday] = useState(() => todayKey(tz));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      setToday(todayKey(tz));
      // Cap at 1h so DST changes and clock drift self-correct.
      timer = setTimeout(tick, Math.min(msUntilNextMidnight(tz) + 250, 3_600_000));
    };
    tick();
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", tick);
    };
  }, [tz]);

  return { today, tz };
}
