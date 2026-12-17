"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Calendar,
  Layers,
  Map,
  Utensils,
  BarChart3,
  Sparkles,
  Settings,
  LogOut,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { DataSportLogo } from "./DataSportLogo";
import { Button } from "@/components/ui/button";

const DESKTOP_NAV = [
  { href: "/", label: "Calendrier", icon: Calendar },
  { href: "/plans", label: "Plans & Blocs", icon: Layers },
  { href: "/race", label: "Course GPX", icon: Map },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/analytics", label: "Analyse", icon: BarChart3 },
  { href: "/coach", label: "Coach IA", icon: Sparkles },
  { href: "/settings", label: "Réglages", icon: Settings },
] as const;

const MOBILE_NAV = [
  { href: "/", label: "Calendrier", icon: Calendar },
  { href: "/plans", label: "Prépa", icon: Layers, matchAlso: "/race" },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/analytics", label: "Analyse", icon: BarChart3 },
  { href: "/coach", label: "Coach", icon: Sparkles },
] as const;

function isRouteActive(pathname: string, href: string, matchAlso?: string): boolean {
  if (href === "/") return pathname === "/";
  if (pathname === href || pathname.startsWith(`${href}/`)) return true;
  if (matchAlso && (pathname === matchAlso || pathname.startsWith(`${matchAlso}/`))) {
    return true;
  }
  return false;
}

export function AppShell({
  children,
  importTrigger,
}: {
  children: React.ReactNode;
  importTrigger?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      {/* Desktop Sidebar (7 clean links) */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card">
        <div className="flex items-center justify-between px-4 h-14 border-b border-border">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <DataSportLogo size={28} />
            <span className="text-sm uppercase tracking-widest font-bold">DataSport</span>
          </Link>
          <ThemeToggle />
        </div>

        <nav className="flex-1 p-2.5 space-y-1">
          {DESKTOP_NAV.map(({ href, label, icon: Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium tracking-wide transition-colors",
                  active
                    ? "bg-secondary text-foreground font-semibold"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-border space-y-1.5">
          {importTrigger}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </Button>
        </div>
      </aside>

      {/* Mobile Top Header (with subtle Settings icon like Whoop) */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between h-12 px-3 border-b border-border bg-card/90 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2 font-bold text-xs uppercase tracking-widest">
          <DataSportLogo size={24} />
          DataSport
        </Link>
        <div className="flex items-center gap-0.5">
          {importTrigger ?? (
            <Link
              href="/?import=1"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-secondary"
              aria-label="Importer"
            >
              <Upload className="h-4 w-4" />
            </Link>
          )}
          <ThemeToggle />
          <Link
            href="/settings"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-secondary",
              pathname.startsWith("/settings") ? "text-foreground bg-secondary" : "text-muted-foreground"
            )}
            aria-label="Réglages"
          >
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-56 pb-20 md:pb-8">
        <div className="mx-auto max-w-6xl px-3 py-4 md:px-6 md:py-6">{children}</div>
      </main>

      {/* Mobile Bottom Navigation (5 icons: Calendrier · Prépa · Nutrition · Analyse · Coach) */}
      <nav className="md:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 h-16 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const active = isRouteActive(
            pathname,
            item.href,
            "matchAlso" in item ? item.matchAlso : undefined
          );
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-wide transition-colors",
                active ? "text-foreground" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
