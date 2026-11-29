import Link from "next/link";
import { Progress } from "@/components/ui/progress";
import { formatWeight, type UnitSystem } from "@/lib/units";

interface Props {
  startKg: number | null;
  currentKg: number | null;
  targetKg: number | null;
  units: UnitSystem;
}

export function GoalProgress({ startKg, currentKg, targetKg, units }: Props) {
  if (startKg === null || currentKg === null || targetKg === null) {
    return (
      <p className="text-sm text-muted-foreground">
        No target weight set.{" "}
        <Link href="/onboarding?edit=1" className="font-medium text-primary hover:underline">
          Set one
        </Link>{" "}
        to track progress toward it.
      </p>
    );
  }
  const span = targetKg - startKg;
  const pct = span === 0 ? 100 : Math.min(100, Math.max(0, ((currentKg - startKg) / span) * 100));
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm text-muted-foreground">
        <span>Start {formatWeight(startKg, units)}</span>
        <span>Target {formatWeight(targetKg, units)}</span>
      </div>
      <Progress value={pct} max={100} label="Progress toward target weight" />
      <p className="mt-2 text-sm">
        <span className="font-medium">{Math.round(pct)}%</span> of the way, {formatWeight(Math.abs(targetKg - currentKg), units)} to go.
      </p>
    </div>
  );
}
