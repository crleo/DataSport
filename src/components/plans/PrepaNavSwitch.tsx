"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Layers, Map } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPRING_SNAPPY } from "@/components/ui/motion-primitives";

/** Shared switcher for 'Prépa' (Plans & Blocs <-> Plan de course GPX) with spring pill. */
export function PrepaNavSwitch({ active }: { active: "plans" | "race" }) {
  const items = [
    { key: "plans" as const, href: "/plans", label: "Plans & Blocs", icon: Layers },
    { key: "race" as const, href: "/race", label: "Course GPX", icon: Map },
  ];

  return (
    <div className="inline-flex rounded-xl border border-border/70 bg-secondary/75 p-1 text-xs">
      {items.map(({ key, href, label, icon: Icon }) => {
        const isActive = active === key;
        return (
          <Link
            key={key}
            href={href}
            prefetch
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition-colors",
              isActive
                ? "text-[#6d5ca6] dark:text-[#c4b5fd]"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {isActive && (
              <motion.span
                layoutId="prepa-switch-pill"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-card shadow-xs"
              />
            )}
            <Icon className="relative z-10 h-3.5 w-3.5" />
            <span className="relative z-10">{label}</span>
          </Link>
        );
      })}
    </div>
  );
}
