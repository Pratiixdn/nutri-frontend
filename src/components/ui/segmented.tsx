"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

interface Props<T extends string> {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}

/** Compact single-choice toggle. Native radios, so arrow keys and screen readers work. */
export function Segmented<T extends string>({ legend, value, onChange, options, className }: Props<T>) {
  const name = useId();
  return (
    <fieldset className={cn("inline-flex rounded-lg bg-muted p-1", className)}>
      <legend className="sr-only">{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="relative">
          <input type="radio" name={name} className="peer sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
          <span className="block cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors peer-checked:bg-card peer-checked:text-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
            {o.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
