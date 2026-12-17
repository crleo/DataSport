"use client";

import * as React from "react";
import { Activity, Plus, Search } from "lucide-react";
import { MET_CATEGORIES, searchMetCompendium, type MetActivityItem } from "@/lib/nutrition/met-compendium";
import { addMetActivityAction } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function MetActivityDialog({ date }: { date: string }) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [durationMin, setDurationMin] = React.useState("30");
  const [savingCode, setSavingCode] = React.useState<string | null>(null);

  const results = React.useMemo(
    () => searchMetCompendium(query, category || null, 35),
    [query, category]
  );

  async function onPick(item: MetActivityItem) {
    const mins = Math.max(1, Number(durationMin) || 30);
    setSavingCode(item.code);
    await addMetActivityAction({
      date,
      compendiumCode: item.code,
      label: item.label,
      category: item.category,
      met: item.met,
      durationMin: mins,
      isAmbulatory: item.isAmbulatory,
    });
    setSavingCode(null);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Activity className="h-3.5 w-3.5" />
          + Activité MET
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Activités MET hors-calendrier (hors vélo)</DialogTitle>
          <DialogDescription>
            Valorisées en dépense NETTE (MB déduit). Les séances de vélo sont comptabilisées uniquement par Puissance (W) depuis le calendrier.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-12 mb-3">
          <div className="sm:col-span-5 relative">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              className="pl-8 text-xs"
              placeholder="Rechercher (ex. randonnée, vélo...)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="sm:col-span-4">
            <NativeSelect
              className="text-xs"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Toutes catégories (17)</option>
              {MET_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="sm:col-span-3 flex items-center gap-1.5">
            <Label className="shrink-0">Min</Label>
            <Input
              type="number"
              min="1"
              max="600"
              className="text-xs"
              value={durationMin}
              onChange={(e) => setDurationMin(e.target.value)}
            />
          </div>
        </div>

        <ul className="max-h-72 overflow-y-auto divide-y divide-border text-xs border border-border rounded-lg">
          {results.map((item) => (
            <li
              key={item.code}
              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-secondary/40"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{item.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {item.category} · <strong>{item.met} MET</strong>
                  {item.isAmbulatory ? " · pas auto-déduits" : ""}
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                disabled={savingCode === item.code}
                onClick={() => void onPick(item)}
              >
                <Plus className="h-3.5 w-3.5" />
                {durationMin}m
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
