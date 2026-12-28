import * as React from "react";
import { cn } from "@/lib/utils";

/** Single continuous open lemniscate curving upward into a rising telemetry curve. */
export const DATASPORT_LOGO_PATH =
  "M 29 35 C 24 42, 12 43, 11 33 C 10 23, 22 21, 29 29 C 34 35, 38 43, 45 41 C 52 39, 52 28, 55 17";

/**
 * DataSport emblem: single-pass lemniscate opening smoothly into a rising curve
 * in matte light mauve -> matte butter yellow gradient.
 */
export function DataSportLogo({
  className,
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  const uid = React.useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={`ds-grad-${uid}`} x1="10" y1="36" x2="56" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c4b5fd" />
          <stop offset="58%" stopColor="#d8ccf2" />
          <stop offset="100%" stopColor="#ebe0a8" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#111118" />
      <rect x="1.25" y="1.25" width="61.5" height="61.5" rx="14.75" stroke="#292938" strokeWidth="1.5" />
      <line
        x1="10"
        y1="33"
        x2="54"
        y2="33"
        stroke="#272736"
        strokeWidth="1"
        strokeDasharray="2 3.5"
      />
      <path
        d={DATASPORT_LOGO_PATH}
        stroke={`url(#ds-grad-${uid})`}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="55" cy="17" r="3" fill="#ebe0a8" />
    </svg>
  );
}
