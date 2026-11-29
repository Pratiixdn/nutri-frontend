import { cn } from "@/lib/utils";

interface Props {
  consumed: number;
  target: number;
  size?: number;
  stroke?: number;
  className?: string;
}

export function CalorieRing({ consumed, target, size = 200, stroke = 14, className }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = target > 0 ? Math.min(consumed / target, 1) : 0;
  const diff = Math.round(target - consumed);
  const over = diff < 0;
  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(consumed)} of ${Math.round(target)} calories eaten, ${Math.abs(diff)} ${over ? "over" : "remaining"}`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          className={cn("transition-[stroke-dashoffset] duration-700 ease-out", over ? "stroke-warning" : "stroke-kcal")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular text-4xl font-semibold tracking-tight">{Math.abs(diff).toLocaleString()}</span>
        <span className="text-sm text-muted-foreground">kcal {over ? "over" : "left"}</span>
      </div>
    </div>
  );
}
