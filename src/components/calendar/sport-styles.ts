import type { SportType } from "@/lib/schemas/settings";

export const SPORT_ACCENT: Record<
  SportType,
  { border: string; badge: string; dot: string; short: string }
> = {
  run: {
    border: "border-l-[#b7a3f5] dark:border-l-[#c4b5fd]",
    badge: "bg-[#c4b5fd]/16 text-[#6d5ca6] dark:text-[#c4b5fd]",
    dot: "bg-[#b7a3f5] dark:bg-[#c4b5fd]",
    short: "Course",
  },
  bike: {
    border: "border-l-[#6fb89c]",
    badge: "bg-[#6fb89c]/16 text-[#2e7d5f] dark:text-[#86ccb0]",
    dot: "bg-[#6fb89c]",
    short: "Vélo",
  },
  swim: {
    border: "border-l-[#8fa8bc]",
    badge: "bg-[#8fa8bc]/16 text-[#46637a] dark:text-[#a8c0d4]",
    dot: "bg-[#8fa8bc]",
    short: "Natation",
  },
  strength: {
    border: "border-l-[#d4b86a] dark:border-l-[#e3ca83]",
    badge: "bg-[#e3ca83]/18 text-[#8a6d1f] dark:text-[#e3ca83]",
    dot: "bg-[#d4b86a] dark:bg-[#e3ca83]",
    short: "Muscu",
  },
  mobility: {
    border: "border-l-[#cda1da]",
    badge: "bg-[#cda1da]/16 text-[#7c4e8a] dark:text-[#d8b5e3]",
    dot: "bg-[#cda1da]",
    short: "Mobilité",
  },
  other: {
    border: "border-l-[#8e8d9e]",
    badge: "bg-[#8e8d9e]/16 text-[#585769] dark:text-[#b2b1c2]",
    dot: "bg-[#8e8d9e]",
    short: "Autre",
  },
};
