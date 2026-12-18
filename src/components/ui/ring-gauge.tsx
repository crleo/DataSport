"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { AnimatedValueText } from "./motion-primitives";

const RING_PALETTE = {
  good: {
    start: "#86ccb0",
    end: "#5fa78b",
    tip: "#a7dec8",
    textTint: "text-[#2e7d5f] dark:text-[#86ccb0]",
  },
  warn: {
    start: "#ebd698",
    end: "#cfb261",
    tip: "#f2e3b6",
    textTint: "text-[#8a6d1f] dark:text-[#e3ca83]",
  },
  alert: {
    start: "#e895a1",
    end: "#cc6876",
    tip: "#f1b2bb",
    textTint: "text-[#a84252] dark:text-[#e895a1]",
  },
  neutral: {
    start: "#c4b5fd",
    end: "#e3ca83",
    tip: "#e3ca83",
    textTint: "text-foreground",
  },
} as const;

/**
 * Matte editorial circular telemetry ring:
 * soft multi-stop gradient (mauve → matte sand), spring arc fill, zero neon glow.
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

          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-secondary"
          />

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
          />

          {pct >= 0.04 && (
            <motion.circle
              cx={tipX}
              cy={tipY}
              r={strokeWidth * 0.32}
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
