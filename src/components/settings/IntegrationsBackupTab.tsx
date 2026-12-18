"use client";

import * as React from "react";
import { Download, RefreshCw, Unlink, Link2 } from "lucide-react";
import { disconnectStravaAction } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { showToast } from "@/components/ui/toast";
import { AiProviderSettingsCard, type AiSettingsStatus } from "./AiProviderSettingsCard";
import { StravaWebhookCard } from "./StravaWebhookCard";
import { IosShortcutCard } from "./IosShortcutCard";
import { V1MigrationCard } from "./V1MigrationCard";

interface IntegrationsStatus extends AiSettingsStatus {
  stravaConfigured: boolean;
  stravaConnected: boolean;
  stravaAthleteId: string | null;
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

  return (
    <div className="space-y-4">
      <AiProviderSettingsCard status={status} />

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
