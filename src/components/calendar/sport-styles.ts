import type { SportType } from "@/lib/schemas/settings";

export const SPORT_ACCENT: Record<
  SportType,
  { border: string; badge: string; dot: string; short: string }
> = {
  run: {
    border: "border-l-sky-500",
    badge: "bg-sky-500/12 text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
    short: "Course",
  },
  bike: {
    border: "border-l-emerald-500",
    badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    short: "Vélo",
  },
  swim: {
    border: "border-l-cyan-500",
    badge: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300",
    dot: "bg-cyan-500",
    short: "Natation",
  },
  strength: {
    border: "border-l-amber-500",
    badge: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    dot: "bg-amber-500",
    short: "Muscu",
  },
  mobility: {
    border: "border-l-violet-500",
    badge: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    dot: "bg-violet-500",
    short: "Mobilité",
  },
  other: {
    border: "border-l-slate-400",
    badge: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
    dot: "bg-slate-400",
    short: "Autre",
  },
};
