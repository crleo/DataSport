"use client";

import * as React from "react";
import { Download, RefreshCw, Unlink, Link2, Sparkles } from "lucide-react";
import { disconnectStravaAction, saveGeminiSettingsAction } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { showToast } from "@/components/ui/toast";
import { StravaWebhookCard } from "./StravaWebhookCard";
import { IosShortcutCard } from "./IosShortcutCard";
import { V1MigrationCard } from "./V1MigrationCard";

interface IntegrationsStatus {
  stravaConfigured: boolean;
  stravaConnected: boolean;
  stravaAthleteId: string | null;
  geminiConfigured: boolean;
  geminiKeySource: "settings" | "env" | "none";
  geminiModel: string;
  importKeyConfigured: boolean;
  appBaseUrl: string;
  stravaWebhookCallbackUrl: string;
}

export function IntegrationsBackupTab({
  status,
}: {
  status: IntegrationsStatus;
}) {
  const [syncDays, setSyncDays] = React.useState<14 | 30 | 90>(14);
  const [syncMsg, setSyncMsg] = React.useState<string | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [apiKey, setApiKey] = React.useState("");
  const [model, setModel] = React.useState(status.geminiModel);
  const [geminiMsg, setGeminiMsg] = React.useState<string | null>(null);
  const [savingGemini, setSavingGemini] = React.useState(false);

  async function triggerStravaSync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await fetch("/api/integrations/strava/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: syncDays }),
      });
      const data = await res.json();
      const msg = data.message ?? (data.ok ? "Synchro terminée." : "Erreur Strava.");
      setSyncMsg(msg);
      showToast(msg, data.ok ? "success" : "error");
    } catch {
      setSyncMsg("Erreur réseau lors de la synchronisation Strava.");
      showToast("Erreur réseau Strava.", "error");
    } finally {
      setSyncing(false);
    }
  }

  async function onSaveGemini(e: React.FormEvent) {
    e.preventDefault();
    setSavingGemini(true);
    setGeminiMsg(null);
    const res = await saveGeminiSettingsAction({
      apiKey: apiKey.trim() || undefined,
      model,
    });
    setGeminiMsg(res.message);
    if (res.ok) setApiKey("");
    setSavingGemini(false);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            <CardTitle>Gemini API</CardTitle>
          </div>
          <Badge variant={status.geminiConfigured ? "success" : "warning"}>
            {status.geminiKeySource === "settings"
              ? "Clé active (Réglages)"
              : status.geminiKeySource === "env"
                ? "Clé active (.env)"
                : "Clé manquante"}
          </Badge>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSaveGemini} className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Modèle Free Tier (fallback 429 auto → 3.5-flash-lite)</Label>
                <NativeSelect value={model} onChange={(e) => setModel(e.target.value)}>
                  <option value="gemini-3.8-flash">gemini-3.8-flash (recommandé — texte + vision)</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (rapide — haut quota)</option>
                  <option value="gemini-3.6-flash">gemini-3.6-flash</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Surcharger la clé API Gemini (optionnel)</Label>
                <Input
                  type="password"
                  placeholder="Laisser vide pour garder la clé active"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              {geminiMsg ? (
                <span className="text-emerald-400 font-medium">{geminiMsg}</span>
              ) : (
                <span className="text-muted-foreground">
                  Jamais incluse dans les exports JSON.
                </span>
              )}
              <Button type="submit" size="sm" disabled={savingGemini}>
                {savingGemini ? "..." : "Enregistrer Gemini"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Strava &amp; Raccourci iOS</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="font-medium">Strava OAuth2 &amp; Webhook</p>
              <p className="text-xs text-muted-foreground">
                {status.stravaConnected
                  ? `Connecté (athlète #${status.stravaAthleteId ?? "—"})`
                  : status.stravaConfigured
                    ? "Application Strava prête — cliquez pour autoriser."
                    : "Définissez STRAVA_CLIENT_ID et STRAVA_CLIENT_SECRET dans .env."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {status.stravaConnected ? (
                <>
                  <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
                    {([14, 30, 90] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSyncDays(d)}
                        className={`px-2 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                          syncDays === d
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground"
                        }`}
                      >
                        {d}j
                      </button>
                    ))}
                  </div>
                  <Button variant="outline" size="sm" onClick={triggerStravaSync} disabled={syncing}>
                    <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                    {syncing ? `Synchro ${syncDays}j...` : `Synchroniser ${syncDays}j`}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void disconnectStravaAction()}>
                    <Unlink className="h-3.5 w-3.5" />
                    Déconnecter
                  </Button>
                </>
              ) : status.stravaConfigured ? (
                <Button asChild size="sm">
                  <a href="/api/integrations/strava/connect">
                    <Link2 className="h-3.5 w-3.5" />
                    Connecter Strava
                  </a>
                </Button>
              ) : (
                <Badge variant="secondary">Non configuré</Badge>
              )}
            </div>
          </div>

          {syncMsg && <p className="text-xs font-medium">{syncMsg}</p>}

          {status.stravaConfigured && status.stravaConnected && (
            <StravaWebhookCard defaultCallbackUrl={status.stravaWebhookCallbackUrl} />
          )}

          <IosShortcutCard
            appBaseUrl={status.appBaseUrl}
            importKeyConfigured={status.importKeyConfigured}
          />
        </CardContent>
      </Card>

      <V1MigrationCard />

      <Card>
        <CardHeader>
          <CardTitle>Sauvegarde</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="outline" size="sm">
            <a href="/api/backup?format=sqlite">
              <Download className="h-4 w-4" />
              SQLite (.db)
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/api/backup?format=json">
              <Download className="h-4 w-4" />
              JSON (hors streams)
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/api/backup?format=json&streams=1">
              <Download className="h-4 w-4" />
              JSON complet (+ streams)
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
