"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, CheckCircle2, AlertCircle, Globe, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function V1MigrationCard() {
  const router = useRouter();
  const [mode, setMode] = React.useState<"file" | "remote">("file");
  const [file, setFile] = React.useState<File | null>(null);
  const [url, setUrl] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [includeWorkouts, setIncludeWorkouts] = React.useState(true);
  const [includeProfile, setIncludeProfile] = React.useState(true);
  const [overwriteExisting, setOverwriteExisting] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{ ok: boolean; message: string } | null>(null);

  async function onSubmitFile(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("includeWorkouts", String(includeWorkouts));
      fd.append("includeProfile", String(includeProfile));
      fd.append("overwriteExisting", String(overwriteExisting));

      const res = await fetch("/api/backup/import-v1", { method: "POST", body: fd });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      setResult({
        ok: Boolean(res.ok && data.ok),
        message: data.message ?? "Import terminé.",
      });
      if (res.ok && data.ok) {
        setFile(null);
        router.refresh();
      }
    } catch {
      setResult({ ok: false, message: "Erreur réseau lors de l'import." });
    } finally {
      setBusy(false);
    }
  }

  async function onSubmitRemote(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/backup/import-v1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          email: email.trim(),
          password,
          includeWorkouts,
          includeProfile,
          overwriteExisting,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      setResult({
        ok: Boolean(res.ok && data.ok),
        message: data.message ?? "Synchronisation terminée.",
      });
      if (res.ok && data.ok) {
        setPassword("");
        router.refresh();
      }
    } catch {
      setResult({ ok: false, message: "Impossible de joindre l'ancienne app." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <ArrowDownToLine className="h-4 w-4 shrink-0" />
          <CardTitle>Synchroniser depuis l&apos;ancienne app (PlanSport V1)</CardTitle>
        </div>
        <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("file")}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
              mode === "file" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            Fichier (.json / .db)
          </button>
          <button
            type="button"
            onClick={() => setMode("remote")}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
              mode === "remote" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            URL directe
          </button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        <p className="text-muted-foreground">
          Récupère vos <strong>pas quotidiens</strong>, check-ins (sommeil, FC repos, HRV, poids),
          repas/calories, activités MET, favoris et séances manquantes (sans doublons Strava/FIT).
        </p>

        <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-lg border border-border bg-secondary/25 p-2.5">
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={includeWorkouts}
              onChange={(e) => setIncludeWorkouts(e.target.checked)}
            />
            <span>Séances manquantes</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={includeProfile}
              onChange={(e) => setIncludeProfile(e.target.checked)}
            />
            <span>Profil &amp; seuils V1</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={overwriteExisting}
              onChange={(e) => setOverwriteExisting(e.target.checked)}
            />
            <span>Écraser valeurs déjà saisies en V2</span>
          </label>
        </div>

        {mode === "file" ? (
          <form onSubmit={onSubmitFile} className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 cursor-pointer hover:bg-secondary/50 min-w-0 max-w-full">
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  {file ? file.name : "Choisir backup .json ou .db (PlanSport V1)"}
                </span>
                <input
                  type="file"
                  accept=".json,.db,.sqlite,.sqlite3"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
              <Button type="submit" size="sm" disabled={busy || !file}>
                {busy ? "Synchronisation..." : "Importer maintenant"}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Dans l&apos;ancienne app : Réglages → Sauvegarde → télécharger le fichier{" "}
              <code>.json</code> ou <code>.db</code>, puis l&apos;importer ici.
            </p>
          </form>
        ) : (
          <form onSubmit={onSubmitRemote} className="space-y-2.5">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>URL ancienne app</Label>
                <Input
                  type="url"
                  placeholder="http://192.168.1.50:3000"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Email (V1)</Label>
                <Input
                  type="email"
                  placeholder="vous@exemple.fr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Mot de passe (V1)</Label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={busy}>
                <Globe className="h-3.5 w-3.5" />
                {busy ? "Connexion & synchro..." : "Synchroniser depuis V1"}
              </Button>
            </div>
          </form>
        )}

        {result && (
          <div
            className={`flex items-start gap-2 rounded-lg p-2.5 ${
              result.ok
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
            }`}
          >
            {result.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{result.message}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
