"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LineChart as LineChartIcon, BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/shared/states";
import { trendLine, type WeightPoint } from "@/lib/nutrition";
import { formatDateKey } from "@/lib/time";
import { toDisplayWeight, weightUnit, type UnitSystem } from "@/lib/units";

const axis = { fontSize: 12, stroke: "var(--muted-foreground)", tickLine: false, axisLine: false } as const;
const tooltipStyle = {
  contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 13, boxShadow: "var(--shadow-card)" },
  labelStyle: { color: "var(--muted-foreground)" },
  cursor: { fill: "var(--muted)", opacity: 0.5 },
} as const;

export interface DayCalories {
  date: string;
  calories: number;
}

/** Calories per day against the target line. Days without logs render as empty, not as fake zeros. */
export function CalorieBarChart({ days, target, height = 220 }: { days: DayCalories[]; target: number | null; height?: number }) {
  const data = useMemo(() => days.map((d) => ({ label: formatDateKey(d.date, { weekday: "short" }), calories: Math.round(d.calories) })), [days]);
  if (!days.some((d) => d.calories > 0)) {
    return <EmptyState icon={BarChart3} title="No intake logged yet" description="Log meals in your food diary and your daily totals appear here." />;
  }
  return (
    <div style={{ height }} role="img" aria-label={`Daily calories for the last ${days.length} days. ${data.map((d) => `${d.label} ${d.calories}`).join(", ")}.`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" {...axis} />
          <YAxis {...axis} />
          <Tooltip {...tooltipStyle} formatter={(v) => [`${Math.round(Number(v))} kcal`, "Eaten"]} />
          {target ? <ReferenceLine y={target} stroke="var(--primary)" strokeDasharray="4 4" /> : null}
          <Bar dataKey="calories" fill="var(--kcal)" radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Daily weigh-ins as dots, 7-day trailing average as the line. Judge the line, not the dots. */
export function WeightTrendChart({ weights, targetKg, units, height = 240 }: { weights: WeightPoint[]; targetKg: number | null; units: UnitSystem; height?: number }) {
  const unit = weightUnit(units);
  const { data, domain } = useMemo(() => {
    const rows = trendLine(weights).map((p) => ({
      label: formatDateKey(p.date, { month: "short", day: "numeric" }),
      weight: toDisplayWeight(p.weightKg, units),
      trend: toDisplayWeight(p.trendKg, units),
    }));
    const values = rows.flatMap((r) => [r.weight, r.trend]);
    if (targetKg !== null) values.push(toDisplayWeight(targetKg, units));
    const lo = values.length ? Math.floor(Math.min(...values) - 1) : 0;
    const hi = values.length ? Math.ceil(Math.max(...values) + 1) : 1;
    return { data: rows, domain: [lo, hi] as [number, number] };
  }, [weights, targetKg, units]);

  if (data.length === 0) {
    return <EmptyState icon={LineChartIcon} title="No weigh-ins yet" description="Log your weight on the Progress page to see your trend." />;
  }
  const latest = data[data.length - 1];
  return (
    <div>
      <div style={{ height }} role="img" aria-label={`Weight trend over ${data.length} entries. Latest trend ${latest?.trend} ${unit}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" {...axis} minTickGap={28} />
            <YAxis {...axis} domain={domain} />
            <Tooltip {...tooltipStyle} formatter={(v, name) => [`${v} ${unit}`, name === "trend" ? "Trend" : "Logged"]} />
            {targetKg !== null && <ReferenceLine y={toDisplayWeight(targetKg, units)} stroke="var(--primary)" strokeDasharray="4 4" />}
            <Line dataKey="weight" stroke="var(--muted-foreground)" strokeWidth={0} dot={{ r: 3, fill: "var(--muted-foreground)", strokeWidth: 0 }} activeDot={{ r: 4 }} isAnimationActive={false} />
            <Line dataKey="trend" stroke="var(--primary)" strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Dots are single weigh-ins. The line is the 7-day average, which is what to watch.</p>
    </div>
  );
}
