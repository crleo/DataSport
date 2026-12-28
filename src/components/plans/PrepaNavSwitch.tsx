"use client";

import Link from "next/link";
import { Layers, Map } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shared switcher for mobile 'Prépa' tab (Plans & Blocs <-> Plan de course GPX). */
export function PrepaNavSwitch({ active }: { active: "plans" | "race" }) {
  return (
    <div className="inline-flex rounded-xl border border-border/70 bg-secondary/70 p-1 text-xs">
      {(
        [
          { key: "plans", href: "/plans", label: "Plans & Blocs", Icon: Layers },
          { key: "race", href: "/race", label: "Plan de course GPX", Icon: Map },
        ] as const
      ).map(({ key, href, label, Icon }) => {
        const isActive = active === key;
        return (
          <Link
            key={key}
            href={href}
            className={cn(
              "tactile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold border transition-all duration-150",
              isActive
                ? "bg-card text-foreground border-[#c4b5fd]/30 shadow-xs"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
  );
}
