"use client";

import * as React from "react";
import { Camera, Sparkles } from "lucide-react";
import type { AiMealEstimate } from "@/lib/schemas/nutrition";
import { addNutritionEntryAction } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";

async function compressImageToBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible.");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function AiMealDialog({ date }: { date: string }) {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"photo" | "text">("photo");
  const [description, setDescription] = React.useState("");
  const [note, setNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [estimate, setEstimate] = React.useState<AiMealEstimate | null>(null);
  const [modelUsed, setModelUsed] = React.useState<string | null>(null);

  async function onAnalyzeText() {
    if (!description.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/nutrition/analyze-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);
      setEstimate(data.estimate);
      setModelUsed(data.modelUsed ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur analyse IA.");
    } finally {
      setBusy(false);
    }
  }

  async function onPickPhoto(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const base64 = await compressImageToBase64(file);
      const res = await fetch("/api/nutrition/analyze-photo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: "image/jpeg",
          contextNote: note.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);
      setEstimate(data.estimate);
      setModelUsed(data.modelUsed ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur analyse photo IA.");
    } finally {
      setBusy(false);
    }
  }

  async function commit(asDirectKcal: boolean) {
    if (!estimate) return;
    const compositionNote =
      estimate.composition.length > 0
        ? estimate.composition.join(" · ")
        : estimate.notes;

    await addNutritionEntryAction({
      date,
      label: estimate.label,
      entryType: asDirectKcal ? "direct_kcal" : "macros",
      source: tab === "photo" ? "ai_photo" : "ai_text",
      proteinG: asDirectKcal ? 0 : estimate.proteinG,
      carbsMealG: asDirectKcal ? 0 : estimate.carbsG,
      carbsEffortG: 0,
      fatG: asDirectKcal ? 0 : estimate.fatG,
      directKcal: asDirectKcal ? estimate.caloriesKcal : 0,
      compositionNote,
    });
    setEstimate(null);
    setDescription("");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Sparkles className="h-3.5 w-3.5" />
          Photo &amp; Compo IA
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Analyse Photo &amp; Composition (Gemini)</DialogTitle>
          <DialogDescription>
            Identifie les ingrédients, estime les calories et affine le TEF réel.
          </DialogDescription>
        </DialogHeader>

        <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs mb-3">
          <button
            type="button"
            onClick={() => setTab("photo")}
            className={`px-3 py-1 rounded-md font-medium cursor-pointer ${tab === "photo" ? "bg-card shadow-xs" : "text-muted-foreground"}`}
          >
            Photo repas
          </button>
          <button
            type="button"
            onClick={() => setTab("text")}
            className={`px-3 py-1 rounded-md font-medium cursor-pointer ${tab === "text" ? "bg-card shadow-xs" : "text-muted-foreground"}`}
          >
            Composition texte
          </button>
        </div>

        {tab === "photo" ? (
          <div className="space-y-2.5">
            <Input
              placeholder="Précision optionnelle (ex. 150g riz cuit, huile d'olive)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <label className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-border p-6 cursor-pointer hover:border-foreground/50 text-xs">
              <Camera className="h-6 w-6" />
              <span>{busy ? "Analyse Gemini en cours..." : "Prendre / choisir une photo"}</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void onPickPhoto(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>
        ) : (
          <div className="space-y-2.5">
            <Textarea
              placeholder="ex. 2 œufs, 80g pain complet, 1/2 avocat, 1 banane"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button size="sm" onClick={onAnalyzeText} disabled={busy}>
              {busy ? "Analyse..." : "Estimer calories & composition"}
            </Button>
          </div>
        )}

        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

        {estimate && (
          <div className="mt-3 rounded-xl border border-border bg-secondary/30 p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <Input
                value={estimate.label}
                onChange={(e) => setEstimate({ ...estimate, label: e.target.value })}
              />
              {modelUsed && (
                <span className="text-[10px] text-muted-foreground shrink-0">{modelUsed}</span>
              )}
            </div>

            {estimate.composition.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-muted-foreground">
                {estimate.composition.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <Label>Kcal</Label>
                <Input
                  type="number"
                  value={estimate.caloriesKcal}
                  onChange={(e) => setEstimate({ ...estimate, caloriesKcal: Number(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label>Prot (g)</Label>
                <Input
                  type="number"
                  value={estimate.proteinG}
                  onChange={(e) => setEstimate({ ...estimate, proteinG: Number(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label>Gluc (g)</Label>
                <Input
                  type="number"
                  value={estimate.carbsG}
                  onChange={(e) => setEstimate({ ...estimate, carbsG: Number(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label>Lip (g)</Label>
                <Input
                  type="number"
                  value={estimate.fatG}
                  onChange={(e) => setEstimate({ ...estimate, fatG: Number(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => void commit(true)}>
                Enregistrer Kcal seules
              </Button>
              <Button size="sm" onClick={() => void commit(false)}>
                Enregistrer (TEF réel affiné)
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
