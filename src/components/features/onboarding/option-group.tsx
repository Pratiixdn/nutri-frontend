import { cn } from "@/lib/utils";

export interface Option<T extends string | number> {
  value: T;
  label: string;
  description?: string;
  visual?: React.ReactNode;
}

interface Props<T extends string | number> {
  legend: string;
  name: string;
  value: T | undefined | null;
  onChange: (value: T) => void;
  options: Option<T>[];
  /** Tailwind grid-cols classes */
  columns?: string;
  compact?: boolean;
  error?: string;
  hideLegend?: boolean;
  optional?: boolean;
}

/** Radio group rendered as selectable cards. Native radios underneath: keyboard + screen-reader correct. */
export function OptionGroup<T extends string | number>({ legend, name, value, onChange, options, columns = "grid-cols-1", compact, error, hideLegend, optional }: Props<T>) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={cn("mb-2 text-sm font-medium", hideLegend && "sr-only")}>
        {legend}
        {optional && <span className="ml-1.5 font-normal text-muted-foreground">Optional</span>}
      </legend>
      <div className={cn("grid gap-2", columns)}>
        {options.map((o) => (
          <label key={String(o.value)} className="relative block cursor-pointer">
            <input type="radio" name={name} value={String(o.value)} checked={value === o.value} onChange={() => onChange(o.value)} className="peer sr-only" />
            <div
              className={cn(
                "h-full rounded-lg border bg-card text-left transition-colors hover:bg-muted peer-checked:border-primary peer-checked:bg-accent peer-checked:ring-1 peer-checked:ring-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                compact ? "px-3 py-2.5 text-center text-sm font-medium" : "p-4",
              )}
            >
              {o.visual}
              <p className={cn(!compact && "font-medium")}>{o.label}</p>
              {o.description && <p className="mt-0.5 text-sm text-muted-foreground">{o.description}</p>}
            </div>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
