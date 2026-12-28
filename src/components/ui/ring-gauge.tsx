"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const TONE_PALETTES = {
  neutral: { start: "#c4b5fd", end: "#a594e8", particleA: "#ebe0a8", particleB: "#c4b5fd" },
  yellow: { start: "#ebe0a8", end: "#d8c278", particleA: "#ebe0a8", particleB: "#c4b5fd" },
  good: { start: "#80c4a8", end: "#62ad8e", particleA: "#ebe0a8", particleB: "#80c4a8" },
  warn: { start: "#ebe0a8", end: "#d6b96e", particleA: "#ebe0a8", particleB: "#c4b5fd" },
  alert: { start: "#df8492", end: "#c86878", particleA: "#df8492", particleB: "#ebe0a8" },
} as const;

const ORBITAL_OFFSETS = [
  { angleDeg: -16, dr: 6.5, r: 1.7, px: "2.5px", py: "-2.5px", pd: "3.1s", pdelay: "0s" },
  { angleDeg: 4, dr: -5.5, r: 1.4, px: "-2px", py: "-2px", pd: "2.7s", pdelay: "0.6s" },
  { angleDeg: -34, dr: 4.5, r: 1.2, px: "2px", py: "2.5px", pd: "3.6s", pdelay: "1.1s" },
  { angleDeg: 14, dr: 5.8, r: 1.5, px: "-2.5px", py: "2px", pd: "3.3s", pdelay: "1.6s" },
  { angleDeg: -58, dr: -4.8, r: 1.1, px: "1.8px", py: "-2.2px", pd: "3.9s", pdelay: "0.3s" },
  { angleDeg: -95, dr: 5.5, r: 1.2, px: "-1.5px", py: "2px", pd: "4.1s", pdelay: "0.9s" },
];

/**
 * Matte Whoop-inspired circular ring gauge with fluid spring fill
 * and subtle matte light-yellow & mauve orbital particles around the arc.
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
  particles = true,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  valueText: string;
  sublabel?: string;
  tone?: keyof typeof TONE_PALETTES;
  size?: number;
  strokeWidth?: number;
  particles?: boolean;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, "");
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const pad = 10;
  const vb = size + pad * 2;
  const center = vb / 2;
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);
  const palette = TONE_PALETTES[tone];

  // Tip angle in radians (arc starts at -90deg top)
  const tipAngle = -Math.PI / 2 + pct * 2 * Math.PI;
  const tipX = center + r * Math.cos(tipAngle);
  const tipY = center + r * Math.sin(tipAngle);

  return (
    <div className={cn("flex flex-col items-center gap-1.5 min-w-0 w-full", className)}>
      <div
        className="relative flex items-center justify-center w-full aspect-square"
        style={{ maxWidth: size + 12, maxHeight: size + 12 }}
      >
        <svg viewBox={`0 0 ${vb} ${vb}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id={`rg-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={palette.start} />
              <stop offset="100%" stopColor={palette.end} />
            </linearGradient>
          </defs>

          {/* Subtle matte track */}
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-secondary/90"
          />

          {/* Faint dashed inner calibration ring (Whoop aesthetic) */}
          <circle
            cx={center}
            cy={center}
            r={r - strokeWidth * 0.95}
            fill="none"
            strokeWidth={0.75}
            strokeDasharray="1.5 4.5"
            className="stroke-border/80"
          />

          {/* Animated progress arc */}
          <g transform={`rotate(-90 ${center} ${center})`}>
            <motion.circle
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke={`url(#rg-${uid})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circ}
              initial={{ strokeDashoffset: circ }}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            />
          </g>

          {/* Subtle terminal cap & floating matte particles near arc tip */}
          {particles && pct > 0.02 && (
            <g>
              <motion.circle
                cx={tipX}
                cy={tipY}
                r={strokeWidth * 0.32}
                fill="#ffffff"
                fillOpacity={0.75}
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 0.75, scale: 1 }}
                transition={{ delay: 0.45, duration: 0.35 }}
              />
              {ORBITAL_OFFSETS.map((p, idx) => {
                const rad = tipAngle + (p.angleDeg * Math.PI) / 180;
                const pr = r + p.dr;
                const cx = center + pr * Math.cos(rad);
                const cy = center + pr * Math.sin(rad);
                const fill = idx % 2 === 0 ? palette.particleA : palette.particleB;
                return (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={p.r}
                    fill={fill}
                    className="ds-particle"
                    style={
                      {
                        "--px": p.px,
                        "--py": p.py,
                        "--pd": p.pd,
                        "--pdelay": p.pdelay,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </g>
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
          <span className="text-sm sm:text-base font-bold tracking-tight tabular-nums leading-none">
            {valueText}
          </span>
          {sublabel && (
            <span className="text-[9px] sm:text-[10px] text-muted-foreground mt-1 leading-none max-w-full truncate">
              {sublabel}
            </span>
          )}
        </div>
      </div>

      {label && (
        <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-muted-foreground text-center leading-tight">
          {label}
        </span>
      )}
    </div>
  );
}
