"use client";

import * as React from "react";
import Link from "next/link";
import {
  Home,
  Calendar,
  Layers,
  Utensils,
  BarChart3,
  Sparkles,
  Upload,
  UserRound,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { DataSportLogo } from "./DataSportLogo";
import { openCommandPalette } from "./CommandPalette";

const MOBILE_NAV = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/calendar", label: "Calendrier", icon: Calendar, matchAlso: "/workouts" },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/plans", label: "Prépa", icon: Layers, matchAlso: "/race" },
  { href: "/analytics", label: "Analyse", icon: BarChart3 },
] as const;

export function isRouteActive(
  pathname: string,
  href: string,
  matchAlso?: string
): boolean {
  if (href === "/") return pathname === "/";
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  if (matchAlso && (pathname === matchAlso || pathname.startsWith(`${matchAlso}/`))) {
    return true;
  }
  return false;
}

export function MobileNavChrome({
  pathname,
  activePath,
  onNavigate,
  importTrigger,
}: {
  pathname: string;
  activePath: string;
  onNavigate: (href: string) => void;
  importTrigger?: React.ReactNode;
}) {
  const coachActive = isRouteActive(activePath, "/coach");
  const profileActive = isRouteActive(activePath, "/profile");
  const activeIndex = MOBILE_NAV.findIndex((item) =>
    isRouteActive(activePath, item.href, "matchAlso" in item ? item.matchAlso : undefined)
  );

  return (
    <>
      <header className="md:hidden fixed top-0 left-0 right-0 z-40 w-full border-b border-border/80 matte-glass mobile-top-bar transform-gpu">
        <div className="flex items-center justify-between h-[54px] px-3.5">
          <Link
            href="/"
            prefetch
            className="flex items-center gap-2 font-bold text-xs uppercase tracking-widest min-w-0"
          >
            <DataSportLogo size={28} />
            <span className="truncate">DataSport</span>
          </Link>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={openCommandPalette}
              className="tactile inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
              aria-label="Rechercher"
            >
              <Search className="h-[18px] w-[18px]" />
            </button>
            {importTrigger ?? (
              <Link
                href="/?import=1"
                className="tactile inline-flex h-9 w-9 items-center justify-center rounded-xl hover:bg-secondary"
                aria-label="Importer"
              >
                <Upload className="h-[18px] w-[18px]" />
              </Link>
            )}
            <Link
              href="/coach"
              prefetch
              onClick={() => !pathname.startsWith("/coach") && onNavigate("/coach")}
              className={cn(
                "tactile inline-flex h-9 w-9 items-center justify-center rounded-xl",
                coachActive
                  ? "bg-[#ebe0a8]/22 text-[#8a6d1f] dark:text-[#ebe0a8]"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              )}
              aria-label="Coach IA"
            >
              <Sparkles className="h-[18px] w-[18px]" />
            </Link>
            <ThemeToggle />
            <Link
              href="/profile"
              prefetch
              onClick={() => !pathname.startsWith("/profile") && onNavigate("/profile")}
              className={cn(
                "tactile inline-flex h-9 w-9 items-center justify-center rounded-full border",
                profileActive
                  ? "border-[#c4b5fd]/60 bg-[#c4b5fd]/22 text-[#6d5ca6] dark:text-[#c4b5fd]"
                  : "border-border bg-secondary/70 text-foreground hover:border-[#c4b5fd]/40"
              )}
              aria-label="Profil athlète"
            >
              <UserRound className="h-[17px] w-[17px]" />
            </Link>
          </div>
        </div>
      </header>

      <nav
        aria-label="Navigation principale"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full border-t border-border/80 matte-glass mobile-bottom-bar transform-gpu"
      >
        <div className="relative grid grid-cols-5 h-[62px] px-1.5 items-center">
          {/* Deterministic GPU-composited sliding pill (never jumps from bottom of screen) */}
          {activeIndex >= 0 && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-0.75rem)/5)] px-0.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
            >
              <div className="h-full w-full rounded-2xl bg-[#c4b5fd]/16 border border-[#c4b5fd]/24" />
            </div>
          )}

          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const matchAlso = "matchAlso" in item ? item.matchAlso : undefined;
            const active = isRouteActive(activePath, item.href, matchAlso);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onClick={() => {
                  if (!isRouteActive(pathname, item.href, matchAlso)) {
                    onNavigate(item.href);
                  }
                }}
                className={cn(
                  "tactile relative z-10 flex flex-col items-center justify-center gap-1 h-[50px] w-full min-w-0 rounded-2xl px-1 text-[10.5px] font-semibold leading-none transition-colors duration-150",
                  active
                    ? "text-[#6d5ca6] dark:text-[#c4b5fd]"
                    : "text-muted-foreground"
                )}
              >
                <Icon className="h-[20px] w-[20px] shrink-0" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
