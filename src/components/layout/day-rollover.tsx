"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useProfile, useSyncTimeZone } from "@/lib/api/hooks";
import { setApiTimeZone } from "@/lib/api/client";
import { detectTimeZone, formatDateKey } from "@/lib/time";
import { useToday } from "@/hooks/use-today";

/**
 * Mounted once inside the app shell. It:
 *  1. tells the API client which timezone to send,
 *  2. keeps the stored profile timezone in sync with the device (when set to automatic),
 *  3. resets the day: at local midnight every date-scoped query refetches, so intake starts at zero.
 */
export function DayRollover() {
  const { today, tz } = useToday();
  const qc = useQueryClient();
  const { data: profile } = useProfile();
  const sync = useSyncTimeZone();
  const previous = useRef(today);
  const synced = useRef<string | null>(null);

  useEffect(() => setApiTimeZone(tz), [tz]);

  useEffect(() => {
    if (previous.current === today) return;
    previous.current = today;
    qc.invalidateQueries();
    toast.success("New day, fresh start", {
      description: `Your intake reset for ${formatDateKey(today, { weekday: "long", day: "numeric", month: "long" })}.`,
    });
  }, [today, qc]);

  useEffect(() => {
    const device = detectTimeZone();
    if (!profile?.timezoneAuto || profile.timezone === device || synced.current === device) return;
    synced.current = device;
    sync.mutate(device);
  }, [profile?.timezoneAuto, profile?.timezone, sync]);

  return null;
}
