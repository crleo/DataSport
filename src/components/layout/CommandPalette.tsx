"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Calendar,
  Layers,
  Map,
  Search,
  Sparkles,
  Utensils,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CommandPaletteResults, type SearchResponse } from "./CommandPaletteResults";

const QUICK_LINKS = [
  { href: "/calendar?view=month", label: "Calendrier — Vue Mensuelle", icon: Calendar },
  { href: "/analytics?tab=recovery", label: "Analyse — Récupération & Douleurs", icon: BarChart3 },
  { href: "/nutrition", label: "Nutrition & DEJ du jour", icon: Utensils },
  { href: "/coach", label: "Ouvrir le Coach IA", icon: Sparkles },
  { href: "/plans", label: "Plans & Blocs d'entraînement", icon: Layers },
  { href: "/race", label: "Plan de course GPX", icon: Map },
];

export function openCommandPalette() {
  window.dispatchEvent(new CustomEvent("datasport:open-search"));
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [sport, setSport] = React.useState<string>("");
  const [results, setResults] = React.useState<SearchResponse | null>(null);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onCustomOpen = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("datasport:open-search", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("datasport:open-search", onCustomOpen);
    };
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (query.trim()) qs.set("q", query.trim());
        if (sport) qs.set("sport", sport);
        const res = await fetch(`/api/search?${qs.toString()}`, { signal: ctrl.signal });
        const data = await res.json();
        if (data.ok) setResults(data as SearchResponse);
      } catch {
        // aborted or network
      } finally {
        setLoading(false);
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [open, query, sport]);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="p-0 overflow-hidden max-w-xl">
        <DialogTitle className="sr-only">Recherche globale DataSport</DialogTitle>
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une séance, note, plan, course GPX..."
            className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 h-8 text-sm"
          />
          <kbd className="hidden sm:inline-flex rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="flex items-center gap-1 px-3.5 py-2 border-b border-border/70 bg-secondary/20 overflow-x-auto">
          {([
            ["", "Tous"],
            ["run", "Course"],
            ["bike", "Vélo"],
            ["swim", "Natation"],
            ["strength", "Muscu"],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSport(k)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium cursor-pointer shrink-0 ${
                sport === k
                  ? "bg-[#c4b5fd]/22 text-[#6d5ca6] dark:text-[#c4b5fd] font-semibold"
                  : "text-muted-foreground hover:bg-secondary"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="max-h-[60dvh] overflow-y-auto p-2.5 space-y-3 text-xs">
          {!query.trim() && !sport && (
            <div className="space-y-1">
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Accès rapide
              </p>
              {QUICK_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => go(item.href)}
                    className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-secondary/70 cursor-pointer"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#c4b5fd] shrink-0" />
                    <span className="font-medium">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <CommandPaletteResults results={results} loading={loading} onNavigate={go} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
