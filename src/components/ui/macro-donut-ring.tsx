"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface MacroSlice {
  name: string;
  grams: number;
  pct: number;
  kcal: number;
  color: string;
}

const AMBIENT_PARTICLES = [
  { angleDeg: -50, dr: 7, r: 1.6, color: "#ebe0a8", px: "2px", py: "-2.5px", pd: "3.2s", pdelay: "0s" },
  { angleDeg: 28, dr: 6.5, r: 1.5, color: "#c4b5fd", px: "-2px", py: "2px", pd: "3.6s", pdelay: "0.7s" },
  { angleDeg: 118, dr: 7, r: 1.3, color: "#ebe0a8", px: "2.2px", py: "1.8px", pd: "3.9s", pdelay: "1.2s" },
  { angleDeg: 205, dr: 6, r: 1.5, color: "#c4b5fd", px: "-1.8px", py: "-2px", pd: "3.4s", pdelay: "0.4s" },
  { angleDeg: 265, dr: -5.5, r: 1.2, color: "#df8a96", px: "1.5px", py: "-1.8px", pd: "4.1s", pdelay: "1.5s" },
];

/**
 * Animated matte segmented donut ring with delicate floating particles
 * for recommended macronutrient split (Glucides / Protéines / Lipides).
 */
export function MacroDonutRing({
  slices,
  centerValue,
  centerSublabel,
  size = 116,
  strokeWidth = 9,
  className,
}: {
  slices: MacroSlice[];
  centerValue: string;
  centerSublabel?: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const pad = 10;
  const vb = size + pad * 2;
  const center = vb / 2;
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const total = Math.max(
    1,
    slices.reduce((sum, s) => sum + Math.max(0, s.kcal), 0)
  );
  const gapPx = 5;

  const segments = React.useMemo(() => {
    let acc = 0;
    return slices.map((s) => {
      const fraction = Math.max(0, s.kcal) / total;
      const segLen = Math.max(0, fraction * circ - gapPx);
      const offset = -acc;
      acc += fraction * circ;
      return { ...s, segLen, offset };
    });
  }, [slices, total, circ]);

  return (
    <div
      className={cn("relative flex items-center justify-center shrink-0 aspect-square", className)}
      style={{ width: size + 12, height: size + 12 }}
    >
      <svg viewBox={`0 0 ${vb} ${vb}`} className="w-full h-full overflow-visible">
        <circle
          cx={center}
          cy={center}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-secondary/80"
        />

        <g transform={`rotate(-90 ${center} ${center})`}>
          {segments.map((seg, idx) => (
            <motion.circle
              key={seg.name}
              cx={center}
              cy={center}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${seg.segLen} ${circ}`}
              initial={{ strokeDashoffset: seg.offset + seg.segLen, opacity: 0.4 }}
              animate={{ strokeDashoffset: seg.offset, opacity: 1 }}
              transition={{
                duration: 0.85,
                delay: idx * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          ))}
        </g>

        {AMBIENT_PARTICLES.map((p, idx) => {
          const rad = (p.angleDeg * Math.PI) / 180;
          const cx = center + (r + p.dr) * Math.cos(rad);
          const cy = center + (r + p.dr) * Math.sin(rad);
          return (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={p.r}
              fill={p.color}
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
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2 pointer-events-none">
        <span className="text-sm font-bold tracking-tight tabular-nums leading-none">
          {centerValue}
        </span>
        {centerSublabel && (
          <span className="text-[9px] text-muted-foreground mt-1 leading-none">
            {centerSublabel}
          </span>
        )}
      </div>
    </div>
  );
}
