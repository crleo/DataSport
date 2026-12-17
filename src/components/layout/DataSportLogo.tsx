import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Monochrome DataSport emblem: an endurance telemetry curve looping cleanly
 * into an infinity symbol (black / white / neutral grays only).
 */
export function DataSportLogo({
  className,
  size = 28,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <rect
        width="64"
        height="64"
        rx="16"
        className="fill-zinc-950 dark:fill-zinc-900"
      />
      <rect
        x="1.5"
        y="1.5"
        width="61"
        height="61"
        rx="14.5"
        className="stroke-zinc-700/70"
        strokeWidth="1.5"
      />
      <line
        x1="10"
        y1="32"
        x2="54"
        y2="32"
        className="stroke-zinc-700/60"
        strokeWidth="1"
        strokeDasharray="2 3"
      />
      <path
        d="M11 40 C15 40 16 25 20 25 C24 25 27 39 34 39 C41 39 48 35 48 30 C48 25 43 22 39 25 C34.5 28.4 31.5 36.2 26.5 38.8 C21.5 41.4 16 37.5 16 32 C16 26.5 21.5 22.8 26.5 25.4 C31.5 28 34.5 35.8 39 39.2 C43 42.2 49 39 51 33 C52 30 53 26 54 24"
        stroke="#F4F5F7"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="53.5" cy="24.5" r="2.8" fill="#FFFFFF" />
      <circle cx="11" cy="40" r="2.1" fill="#71717A" />
    </svg>
  );
}
