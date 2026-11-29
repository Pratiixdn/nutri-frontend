import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const tones = {
  protein: { dot: "bg-protein", bar: "bg-protein" },
  carbs: { dot: "bg-carbs", bar: "bg-carbs" },
  fat: { dot: "bg-fat", bar: "bg-fat" },
  kcal: { dot: "bg-kcal", bar: "bg-kcal" },
} as const;

interface Props {
  label: string;
  consumed: number;
  target: number;
  unit?: "g" | "kcal";
  tone: keyof typeof tones;
}

export function MacroCard({ label, consumed, target, unit = "g", tone }: Props) {
  const t = tones[tone];
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className={`size-2 rounded-full ${t.dot}`} aria-hidden />
          {label}
        </div>
        <p className="tabular text-2xl font-semibold tracking-tight">
          {Math.round(consumed).toLocaleString()}
          <span className="text-base font-normal text-muted-foreground">
            {" "}
            / {Math.round(target).toLocaleString()} {unit}
          </span>
        </p>
        <Progress value={consumed} max={target} label={`${label} progress`} barClassName={t.bar} />
      </CardContent>
    </Card>
  );
}
