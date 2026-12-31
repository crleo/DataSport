"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Home,
  Calendar,
  Layers,
  Map,
  Utensils,
  BarChart3,
  Sparkles,
  Settings,
  LogOut,
  UserRound,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { DataSportLogo } from "./DataSportLogo";
import { MobileNavChrome, isRouteActive } from "./MobileNavChrome";
import { CommandPalette, openCommandPalette } from "./CommandPalette";
import { SplashLoader } from "./SplashLoader";
import { Button } from "@/components/ui/button";
import { ToastViewport } from "@/components/ui/toast";
import { MotionProvider } from "@/components/ui/motion";

const DESKTOP_NAV = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/calendar", label: "Calendrier", icon: Calendar, matchAlso: "/workouts" },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/plans", label: "Plans & Blocs", icon: Layers },
  { href: "/race", label: "Course GPX", icon: Map },
  { href: "/analytics", label: "Analyse", icon: BarChart3 },
  { href: "/coach", label: "Coach IA", icon: Sparkles },
  { href: "/profile", label: "Profil athlète", icon: UserRound },
  { href: "/settings", label: "Réglages", icon: Settings },
] as const;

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

  const activePath = pendingHref ?? pathname;
  const coachActive = isRouteActive(activePath, "/coach");
  const profileActive = isRouteActive(activePath, "/profile");

  return (
    <MotionProvider>
      <SplashLoader />
      <div className="min-h-dvh w-full max-w-full flex flex-col md:flex-row bg-background">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-border/80 bg-card/95">
          <div className="flex items-center justify-between px-4 h-14 border-b border-border/80">
            <Link href="/" prefetch className="flex items-center gap-2.5 font-bold tracking-tight">
              <DataSportLogo size={28} />
              <span className="text-sm uppercase tracking-widest">DataSport</span>
            </Link>
            <ThemeToggle />
          </div>

          <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
            {DESKTOP_NAV.map((item) => {
              const Icon = item.icon;
              const matchAlso = "matchAlso" in item ? item.matchAlso : undefined;
              const active = isRouteActive(activePath, item.href, matchAlso);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => {
                    if (!isRouteActive(pathname, item.href, matchAlso)) setPendingHref(item.href);
                  }}
                  className={cn(
                    "tactile flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium tracking-wide border transition-all duration-150",
                    active
                      ? "bg-[#c4b5fd]/16 border-[#c4b5fd]/26 text-[#6d5ca6] dark:text-[#c4b5fd] font-semibold"
                      : "border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="p-2.5 border-t border-border/80 space-y-1.5">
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

        <MobileNavChrome
          pathname={pathname}
          activePath={activePath}
          onNavigate={setPendingHref}
          importTrigger={importTrigger}
        />

        {/* Main Content */}
        <main className="flex-1 min-w-0 w-full overflow-x-clip md:pl-60 mobile-main-shell">
          <div className="min-w-0 w-full mx-auto max-w-6xl px-3.5 py-3.5 md:px-6 md:py-5">
            {/* Desktop Top Profile & Coach shortcut bar */}
            <div className="hidden md:flex items-center justify-end gap-2 mb-4">
              <button
                type="button"
                onClick={openCommandPalette}
                className="tactile inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:border-[#c4b5fd]/45 cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Rechercher…</span>
                <kbd className="rounded border border-border bg-secondary px-1 text-[10px] font-mono">
                  ⌘K
                </kbd>
              </button>
              <Link
                href="/coach"
                prefetch
                className={cn(
                  "tactile inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold",
                  coachActive
                    ? "border-[#ebe0a8]/50 bg-[#ebe0a8]/18 text-[#8a6d1f] dark:text-[#ebe0a8]"
                    : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-[#ebe0a8]/40"
                )}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#8a6d1f] dark:text-[#ebe0a8]" />
                Coach IA
              </Link>
              <Link
                href="/profile"
                prefetch
                className={cn(
                  "tactile inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
                  profileActive
                    ? "border-[#c4b5fd]/55 bg-[#c4b5fd]/18 text-[#6d5ca6] dark:text-[#c4b5fd]"
                    : "border-border bg-card text-foreground hover:border-[#c4b5fd]/45"
                )}
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#c4b5fd]/22 text-[#6d5ca6] dark:text-[#c4b5fd]">
                  <UserRound className="h-3.5 w-3.5" />
                </span>
                Profil
              </Link>
            </div>

            <motion.div
              key={pathname}
              initial={{ opacity: 0.45 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {children}
            </motion.div>
          </div>
        </main>

        <CommandPalette />
        <ToastViewport />
      </div>
    </MotionProvider>
  );
}
