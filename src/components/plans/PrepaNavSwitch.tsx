import Link from "next/link";
import { Layers, Map } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shared switcher for mobile 'Prépa' tab (Plans & Blocs <-> Plan de course GPX). */
export function PrepaNavSwitch({ active }: { active: "plans" | "race" }) {
  return (
    <div className="inline-flex rounded-lg bg-secondary p-1 text-xs">
      <Link
        href="/plans"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors",
          active === "plans"
            ? "bg-card text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Layers className="h-3.5 w-3.5" />
        Plans &amp; Blocs
      </Link>
      <Link
        href="/race"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition-colors",
          active === "race"
            ? "bg-card text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Map className="h-3.5 w-3.5" />
        Plan de course GPX
      </Link>
    </div>
  );
}
