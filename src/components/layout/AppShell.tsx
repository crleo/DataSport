"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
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
import { ToastViewport } from "@/components/ui/toast";
import { MotionProvider, SPRING_SNAPPY } from "@/components/ui/motion-primitives";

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
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <MotionProvider>
      <div className="min-h-dvh w-full max-w-full flex flex-col md:flex-row bg-background">
        {/* Desktop Sidebar with sliding layoutId spring highlight */}
        <aside className="hidden md:flex md:w-58 md:flex-col md:fixed md:inset-y-0 border-r border-border bg-card/95">
          <div className="flex items-center justify-between px-4 h-15 border-b border-border">
            <Link href="/" prefetch className="flex items-center gap-2.5 font-bold tracking-tight">
              <DataSportLogo size={30} />
              <span className="text-sm uppercase tracking-[0.16em] font-extrabold">DataSport</span>
            </Link>
            <ThemeToggle />
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {DESKTOP_NAV.map(({ href, label, icon: Icon }) => {
              const active = isRouteActive(pendingHref ?? pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch
                  onClick={() => {
                    if (!isRouteActive(pathname, href)) setPendingHref(href);
                  }}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold tracking-wide transition-colors",
                    active
                      ? "text-[#6d5ca6] dark:text-[#c4b5fd]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-active"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-xl border border-[#c4b5fd]/30 bg-[#c4b5fd]/14"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10">{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-border space-y-1.5">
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

        {/* Mobile Top Header (fixed, Dynamic Island safe-area aware) */}
        <header className="md:hidden fixed top-0 left-0 right-0 z-40 w-full border-b border-border bg-card mobile-top-bar transform-gpu">
          <div className="flex items-center justify-between h-[52px] px-3.5">
            <Link
              href="/"
              prefetch
              className="flex items-center gap-2 font-extrabold text-xs uppercase tracking-[0.16em] min-w-0"
            >
              <DataSportLogo size={26} />
              <span className="truncate">DataSport</span>
            </Link>
            <div className="flex items-center gap-1 shrink-0">
              {importTrigger ?? (
                <Link
                  href="/?import=1"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl hover:bg-secondary"
                  aria-label="Importer"
                >
                  <Upload className="h-[18px] w-[18px]" />
                </Link>
              )}
              <ThemeToggle />
              <Link
                href="/settings"
                prefetch
                onClick={() => {
                  if (!pathname.startsWith("/settings")) setPendingHref("/settings");
                }}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
                  isRouteActive(pendingHref ?? pathname, "/settings")
                    ? "text-[#6d5ca6] dark:text-[#c4b5fd] bg-[#c4b5fd]/16"
                    : "text-muted-foreground hover:bg-secondary"
                )}
                aria-label="Réglages"
              >
                <Settings className="h-[18px] w-[18px]" />
              </Link>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 min-w-0 w-full overflow-x-clip md:pl-58 mobile-main-shell">
          <div className="min-w-0 w-full mx-auto max-w-6xl px-3.5 py-3.5 md:px-6 md:py-6">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Navigation with sliding layoutId spring pill */}
        <nav
          aria-label="Navigation principale"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 w-full border-t border-border bg-card mobile-bottom-bar transform-gpu"
        >
          <div className="grid grid-cols-5 h-[62px] px-1.5 items-center gap-0.5">
            {MOBILE_NAV.map((item) => {
              const Icon = item.icon;
              const matchAlso = "matchAlso" in item ? item.matchAlso : undefined;
              const active = isRouteActive(pendingHref ?? pathname, item.href, matchAlso);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => {
                    if (!isRouteActive(pathname, item.href, matchAlso)) {
                      setPendingHref(item.href);
                    }
                  }}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1 h-[50px] w-full min-w-0 rounded-xl px-1 text-[11px] font-semibold leading-none transition-colors active:scale-95",
                    active ? "text-[#6d5ca6] dark:text-[#c4b5fd]" : "text-muted-foreground"
                  )}
                >
                  {active && (
                    <>
                      <motion.span
                        layoutId="mobile-nav-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-xl bg-[#c4b5fd]/14 border border-[#c4b5fd]/25"
                      />
                      <motion.span
                        layoutId="mobile-nav-bar"
                        transition={SPRING_SNAPPY}
                        className="absolute -top-[7px] h-[3px] w-7 rounded-full bg-[#d4b86a] dark:bg-[#e3ca83]"
                      />
                    </>
                  )}
                  <Icon className="relative z-10 h-[21px] w-[21px] shrink-0" />
                  <span className="relative z-10 truncate max-w-full">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
        <ToastViewport />
      </div>
    </MotionProvider>
  );
}
