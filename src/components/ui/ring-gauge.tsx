import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Understated circular ring gauge (matte tones, zero animation overhead, zero glow).
 */
export function RingGauge({
  value,
  max = 100,
  label,
  valueText,
  sublabel,
  tone = "neutral",
  size = 96,
  strokeWidth = 7,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  valueText: string;
  sublabel?: string;
  tone?: "neutral" | "good" | "warn" | "alert";
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);

  const strokeColor =
    tone === "good"
      ? "#6fb89c"
      : tone === "warn"
        ? "#e2cc8c"
        : tone === "alert"
          ? "#df7a88"
          : "#c4b5fd";

  return (
    <div className={cn("flex flex-col items-center gap-1 min-w-0 w-full", className)}>
      <div
        className="relative flex items-center justify-center w-full aspect-square"
        style={{ maxWidth: size, maxHeight: size }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-secondary"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1.5">
          <span className="text-sm sm:text-base font-bold tracking-tight tabular-nums leading-none">
            {valueText}
          </span>
          {sublabel && (
            <span className="text-[9px] sm:text-[10px] text-muted-foreground mt-0.5 leading-none max-w-full truncate">
              {sublabel}
            </span>
          )}
        </div>
      </div>
      <span className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-muted-foreground text-center leading-tight">
        {label}
      </span>
    </div>
  );
}
