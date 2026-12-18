"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { AnimatedValueText } from "./motion-primitives";

const RING_PALETTE = {
  good: {
    start: "#34d399",
    end: "#10b981",
    tip: "#6ee7b7",
    glow: "drop-shadow(0 0 8px rgba(16,185,129,0.5))",
    textTint: "text-emerald-600 dark:text-emerald-300",
  },
  warn: {
    start: "#fde047",
    end: "#f59e0b",
    tip: "#fef08a",
    glow: "drop-shadow(0 0 8px rgba(245,158,11,0.5))",
    textTint: "text-amber-600 dark:text-amber-300",
  },
  alert: {
    start: "#fb7185",
    end: "#e11d48",
    tip: "#fda4af",
    glow: "drop-shadow(0 0 8px rgba(244,63,94,0.55))",
    textTint: "text-rose-600 dark:text-rose-300",
  },
  neutral: {
    start: "#38bdf8",
    end: "#0284c7",
    tip: "#7dd3fc",
    glow: "drop-shadow(0 0 8px rgba(56,189,248,0.48))",
    textTint: "text-foreground",
  },
} as const;

/**
 * Whoop v2 × Campus Coach circular telemetry ring:
 * multi-stop SVG gradient, spring arc animation, glowing tip dot, and animated counter.
 */
export function RingGauge({
  value,
  max = 100,
  label,
  valueText,
  sublabel,
  tone = "neutral",
  size = 96,
  strokeWidth = 7.5,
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
  const gradId = React.useId().replace(/:/g, "");
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const center = size / 2;
  const r = (size - strokeWidth - 2) / 2;
  const circ = 2 * Math.PI * r;
  const targetOffset = circ * (1 - pct);
  const pal = RING_PALETTE[tone];

  // Tip dot coordinates along the arc (starting from -90deg top)
  const angle = -Math.PI / 2 + pct * 2 * Math.PI;
  const tipX = center + r * Math.cos(angle);
  const tipY = center + r * Math.sin(angle);

  return (
    <motion.div
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 450, damping: 28 }}
      className={cn("flex flex-col items-center gap-1.5 min-w-0 w-full", className)}
    >
      <div
        className="relative flex items-center justify-center w-full aspect-square"
        style={{ maxWidth: size, maxHeight: size }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={pal.start} />
              <stop offset="100%" stopColor={pal.end} />
            </linearGradient>
          </defs>

          {/* Subtle track ring */}
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-secondary"
          />

          {/* Spring-animated progress arc */}
          <motion.circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            transform={`rotate(-90 ${center} ${center})`}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ type: "spring", stiffness: 75, damping: 17, mass: 0.9 }}
            style={{ filter: pct > 0 ? pal.glow : undefined }}
          />

          {/* Luminous arc end-cap dot */}
          {pct >= 0.04 && (
            <motion.circle
              cx={tipX}
              cy={tipY}
              r={strokeWidth * 0.34}
              fill={pal.tip}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.38, duration: 0.25 }}
            />
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-1.5">
          <AnimatedValueText
            text={valueText}
            className={cn(
              "text-sm sm:text-base font-extrabold tracking-tight tabular-nums leading-none",
              pal.textTint
            )}
          />
          {sublabel && (
            <span className="text-[9px] sm:text-[10px] text-muted-foreground mt-1 leading-none max-w-full truncate">
              {sublabel}
            </span>
          )}
        </div>
      </div>

      <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center leading-tight">
        {label}
      </span>
    </motion.div>
  );
}
