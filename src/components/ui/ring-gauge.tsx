"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Whoop / Campus Coach circular ring gauge with smooth entrance fill
 * and expressive physiological status glow.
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
  const targetOffset = circ * (1 - pct);

  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const strokeClass =
    tone === "good"
      ? "stroke-emerald-400"
      : tone === "warn"
        ? "stroke-amber-400"
        : tone === "alert"
          ? "stroke-rose-500"
          : "stroke-sky-400";

  const glowStyle =
    tone === "good"
      ? "drop-shadow(0 0 6px rgba(52,211,153,0.45))"
      : tone === "warn"
        ? "drop-shadow(0 0 6px rgba(251,191,36,0.45))"
        : tone === "alert"
          ? "drop-shadow(0 0 6px rgba(244,63,94,0.5))"
          : "drop-shadow(0 0 5px rgba(56,189,248,0.35))";

  return (
    <div className={cn("flex flex-col items-center gap-1 min-w-0 w-full", className)}>
      <div
        className="relative flex items-center justify-center w-full aspect-square"
        style={{ maxWidth: size, maxHeight: size }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90 overflow-visible">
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
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={mounted ? targetOffset : circ}
            style={{ filter: pct > 0 ? glowStyle : undefined }}
            className={cn(
              "transition-[stroke-dashoffset] duration-700 ease-out",
              strokeClass
            )}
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
