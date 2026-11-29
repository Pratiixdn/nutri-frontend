import type { Goal } from "@/lib/api/schemas";

/** Small abstract illustration: bars rise or fall with the goal; a dumbbell marks the muscle variants. */
export function GoalIllustration({ goal }: { goal: Goal }) {
  const up = goal.startsWith("gain");
  const muscle = goal.endsWith("muscle");
  const heights = up ? [14, 24, 34] : [34, 24, 14];
  return (
    <svg viewBox="0 0 104 48" className="mb-3 h-12 w-[104px] text-primary" aria-hidden>
      {heights.map((h, i) => (
        <rect key={i} x={2 + i * 18} y={44 - h} width="12" height={h} rx="3" fill="currentColor" opacity={0.3 + (up ? i : 2 - i) * 0.3} />
      ))}
      {muscle ? (
        <g fill="currentColor" transform="translate(60 14)">
          <rect x="0" y="2" width="5" height="16" rx="2" />
          <rect x="-5" y="6" width="4" height="8" rx="1.5" />
          <rect x="5" y="8" width="20" height="4" rx="2" />
          <rect x="25" y="2" width="5" height="16" rx="2" />
          <rect x="31" y="6" width="4" height="8" rx="1.5" />
        </g>
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          {up ? <path d="M78 36V12m-8 8 8-8 8 8" /> : <path d="M78 12v24m-8-8 8 8 8-8" />}
        </g>
      )}
    </svg>
  );
}
