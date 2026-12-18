"use client";

import * as React from "react";
import { Check, SlidersHorizontal, Sparkles, Trash2, X } from "lucide-react";
import type { AdaptedWeekProposal } from "@/lib/ai/plan-generator";
import type { LocalAdaptPreset } from "@/lib/training/local-plan-engine";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { applyAdaptedWeekTargetsAction } from "@/actions/weekly-targets";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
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

const LOCAL_PRESETS: Array<{ id: LocalAdaptPreset; label: string; hint: string }> = [
  { id: "busy", label: "Semaine chargée", hint: "-1 créneau, formats courts" },
  { id: "fatigue", label: "Fatigue / Alléger", hint: "Convertit en Z1 souple" },
  { id: "more_time", label: "+1 créneau EF", hint: "Ajoute 45 min Z1 facile" },
  { id: "cross_train", label: "Sport croisé", hint: "Bascule 1 course → vélo Z1" },
];

export function WeeklyAdaptDialog({ weekStart }: { weekStart: string }) {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"local" | "ai">("local");
  const [request, setRequest] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [applying, setApplying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [proposal, setProposal] = React.useState<AdaptedWeekProposal | null>(null);

  async function runLocalPreset(preset: LocalAdaptPreset) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/plans/adapt-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart, mode: "local", preset }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) setError(json.message ?? "Adaptation impossible.");
      else setProposal(json.proposal as AdaptedWeekProposal);
    } catch {
      setError("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }

  async function onSubmitAi(e: React.FormEvent) {
    e.preventDefault();
    if (request.trim().length < 3) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/plans/adapt-week", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart, mode: "ai", userRequest: request.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) setError(json.message ?? "Adaptation IA indisponible.");
      else setProposal(json.proposal as AdaptedWeekProposal);
    } catch {
      setError("Erreur réseau lors de l'appel IA.");
    } finally {
      setLoading(false);
    }
  }

  async function onApply() {
    if (!proposal) return;
    setApplying(true);
    setError(null);
    const res = await applyAdaptedWeekTargetsAction({
      weekStart,
      sessions: proposal.sessions,
    });
    setApplying(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setProposal(null);
    setRequest("");
    setOpen(false);
  }

  function removeSession(idx: number) {
    if (!proposal) return;
    setProposal({
      ...proposal,
      sessions: proposal.sessions.filter((_, i) => i !== idx),
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="h-7 px-2.5 text-xs">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#e2cc8c]" />
          Adapter
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adapter le lot de la semaine ({weekStart})</DialogTitle>
          <DialogDescription>
            Ajuste uniquement les séances restantes — tes séances déjà validées sont conservées.
          </DialogDescription>
        </DialogHeader>

        <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5 text-xs mb-3">
          <button
            type="button"
            onClick={() => setTab("local")}
            className={cn(
              "rounded px-3 py-1 transition-colors cursor-pointer",
              tab === "local" ? "bg-card text-foreground font-medium" : "text-muted-foreground"
            )}
          >
            Local (instantané)
          </button>
          <button
            type="button"
            onClick={() => setTab("ai")}
            className={cn(
              "rounded px-3 py-1 transition-colors cursor-pointer",
              tab === "ai" ? "bg-card text-foreground font-medium" : "text-muted-foreground"
            )}
          >
            IA (consigne libre)
          </button>
        </div>

        {tab === "local" ? (
          <div className="grid grid-cols-2 gap-2 text-xs">
            {LOCAL_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={loading}
                onClick={() => void runLocalPreset(p.id)}
                className="text-left rounded-lg border border-border bg-secondary/25 hover:bg-secondary/50 p-2.5 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-foreground">{p.label}</div>
                <div className="text-[11px] text-muted-foreground">{p.hint}</div>
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={onSubmitAi} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label>Contrainte ou ressenti</Label>
              <Input
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                placeholder="ex. Déplacement pro jeudi-vendredi, seulement 2 créneaux de 45 min..."
                required
              />
            </div>
            <Button type="submit" size="sm" disabled={loading}>
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? "Analyse..." : "Proposer via IA"}
            </Button>
          </form>
        )}

        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

        {proposal && (
          <div className="mt-4 space-y-3 rounded-lg border border-primary/30 bg-secondary/20 p-3 text-xs">
            {proposal.rationale && (
              <p className="text-muted-foreground leading-relaxed">{proposal.rationale}</p>
            )}
            <div className="space-y-1.5">
              {proposal.sessions.map((s, idx) => (
                <div
                  key={`${s.title}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px]">
                        {SPORT_LABELS[s.sport]}
                      </Badge>
                      <span className="font-medium truncate">{s.title}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {s.plannedDurationMin} min · ~{s.plannedTss} TSS
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSession(idx)}
                    className="text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
                    aria-label="Retirer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" size="sm" variant="ghost" onClick={() => setProposal(null)} disabled={applying}>
                <X className="h-3.5 w-3.5" />
                Refuser
              </Button>
              <Button type="button" size="sm" onClick={() => void onApply()} disabled={applying}>
                <Check className="h-3.5 w-3.5" />
                {applying ? "Application..." : "Appliquer ce lot"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
