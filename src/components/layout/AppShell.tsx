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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";
import { DataSportLogo } from "./DataSportLogo";
import { MobileNavChrome, isRouteActive } from "./MobileNavChrome";
import { Button } from "@/components/ui/button";
import { ToastViewport } from "@/components/ui/toast";
import { MotionProvider } from "@/components/ui/motion";

const DESKTOP_NAV = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/calendar", label: "Calendrier", icon: Calendar },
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
            {DESKTOP_NAV.map(({ href, label, icon: Icon }) => {
              const active = isRouteActive(activePath, href);
              return (
                <Link
                  key={href}
                  href={href}
                  prefetch
                  onClick={() => {
                    if (!isRouteActive(pathname, href)) setPendingHref(href);
                  }}
                  className={cn(
                    "tactile relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium tracking-wide",
                    active
                      ? "text-[#6d5ca6] dark:text-[#c4b5fd] font-semibold"
                      : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-[#c4b5fd]/16 border border-[#c4b5fd]/25"
                    />
                  )}
                  <Icon className="relative h-4 w-4 shrink-0" />
                  <span className="relative">{label}</span>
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
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </div>
        </main>

        <ToastViewport />
      </div>
    </MotionProvider>
  );
}
