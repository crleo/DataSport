"use client";

import * as React from "react";
import { Check, Globe, MapPin, Mountain, Search, X } from "lucide-react";
import type { RaceCatalogItem, RaceCategory } from "@/lib/race/race-catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const CATEGORY_TABS: Array<{ id: RaceCategory | "all"; label: string }> = [
  { id: "all", label: "Toutes" },
  { id: "10k", label: "10 km" },
  { id: "semi", label: "Semi" },
  { id: "marathon", label: "Marathon" },
  { id: "trail", label: "Trail" },
  { id: "cyclo", label: "Cyclo" },
  { id: "triathlon", label: "Triathlon" },
];

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function RaceSearchCard({
  initialRaces,
  selectedRace,
  onSelectRace,
  onClearRace,
}: {
  initialRaces: RaceCatalogItem[];
  selectedRace: RaceCatalogItem | null;
  onSelectRace: (race: RaceCatalogItem) => void;
  onClearRace: () => void;
}) {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<RaceCategory | "all">("all");
  const [webRaces, setWebRaces] = React.useState<RaceCatalogItem[]>([]);
  const [searchingWeb, setSearchingWeb] = React.useState(false);
  const [webNote, setWebNote] = React.useState<string | null>(null);
  const [showAll, setShowAll] = React.useState(false);

  const mergedRaces = React.useMemo(() => {
    const tokens = normalize(query.trim()).split(/\s+/).filter(Boolean);
    const localFiltered = initialRaces.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (tokens.length === 0) return true;
      const hay = normalize(
        `${r.name} ${r.location} ${r.country} ${r.category} ${r.distanceKm}km ${r.notes ?? ""}`
      );
      return tokens.every((t) => hay.includes(t));
    });
    const seen = new Set(localFiltered.map((r) => normalize(r.name)));
    const extraWeb = webRaces.filter(
      (w) => (category === "all" || w.category === category) && !seen.has(normalize(w.name))
    );
    return [...extraWeb, ...localFiltered];
  }, [initialRaces, webRaces, query, category]);

  async function runWebSearch() {
    if (query.trim().length < 2) {
      setWebNote("Saisis au moins 2 caractères pour lancer la recherche web.");
      return;
    }
    setSearchingWeb(true);
    setWebNote(null);
    try {
      const res = await fetch("/api/races/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: query.trim(), category, includeWeb: true }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setWebNote(json.message ?? "Recherche web indisponible.");
      } else {
        const onlyWeb = (json.races as RaceCatalogItem[]).filter((r) => r.source === "web");
        const sources = Array.isArray(json.sourcesUsed) ? (json.sourcesUsed as string[]) : [];
        setWebRaces(onlyWeb);
        setWebNote(
          onlyWeb.length > 0
            ? `${onlyWeb.length} course(s) trouvée(s) en ligne${sources.length ? ` (${sources.join(", ")})` : ""}.`
            : "Aucune nouvelle course trouvée en ligne pour cette requête."
        );
      }
    } catch {
      setWebNote("Erreur réseau lors de la recherche web.");
    } finally {
      setSearchingWeb(false);
    }
  }

  const visibleRaces = showAll ? mergedRaces : mergedRaces.slice(0, 6);

  return (
    <Card>
      <CardHeader className="pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Search className="h-4 w-4 text-primary" />
            Rechercher une course
          </CardTitle>
          {selectedRace && (
            <div className="flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-2.5 py-0.5 text-[11px] text-primary">
              <Check className="h-3 w-3" />
              <span className="max-w-[200px] truncate font-medium">{selectedRace.name}</span>
              <button
                type="button"
                onClick={onClearRace}
                className="ml-0.5 hover:text-foreground cursor-pointer"
                aria-label="Retirer la sélection"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void runWebSearch();
              }
            }}
            placeholder="Nom, ville, distance (ex. Annecy, SaintéLyon, 10km, Étape du Tour...)"
            className="flex-1"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void runWebSearch()}
            disabled={searchingWeb}
            className="shrink-0"
          >
            <Globe className="h-3.5 w-3.5 text-[#e2cc8c]" />
            {searchingWeb ? "Recherche..." : "Recherche web"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-1">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[11px] transition-colors cursor-pointer",
                category === tab.id
                  ? "border-primary/40 bg-primary/12 text-foreground font-medium"
                  : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {webNote && <p className="text-[11px] text-muted-foreground">{webNote}</p>}

        {visibleRaces.length === 0 ? (
          <p className="py-3 text-center text-muted-foreground">
            Aucune course dans le catalogue — clique sur <strong>Recherche web</strong> ou saisis ta course ci-dessous.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRaces.map((race) => {
              const active = selectedRace?.id === race.id;
              return (
                <button
                  key={race.id}
                  type="button"
                  onClick={() => onSelectRace(race)}
                  className={cn(
                    "text-left rounded-lg border p-2.5 transition-colors cursor-pointer space-y-1",
                    active
                      ? "border-primary/50 bg-primary/10"
                      : "border-border bg-secondary/25 hover:border-border/90 hover:bg-secondary/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-foreground leading-snug line-clamp-1">
                      {race.name}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "shrink-0 text-[10px]",
                        race.source === "web" && "border-[#e2cc8c]/40 text-[#e2cc8c]"
                      )}
                    >
                      {race.source === "web" ? "Web" : race.category}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span className="font-mono text-foreground/90">{race.date}</span>
                    <span>{race.distanceKm} km</span>
                    {race.elevationGainM > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Mountain className="h-3 w-3" />
                        {race.elevationGainM}m
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 truncate">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {race.location}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {mergedRaces.length > 6 && (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowAll((v) => !v)}
              className="text-[11px] text-muted-foreground"
            >
              {showAll ? "Afficher moins" : `Voir les ${mergedRaces.length - 6} autres courses`}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
