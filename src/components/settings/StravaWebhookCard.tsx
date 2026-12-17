"use client";

import * as React from "react";
import { Radio, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

interface Subscription {
  id: number;
  callback_url: string;
}

export function StravaWebhookCard({
  defaultCallbackUrl,
}: {
  defaultCallbackUrl: string;
}) {
  const [sub, setSub] = React.useState<Subscription | null>(null);
  const [checked, setChecked] = React.useState(false);
  const [callbackUrl, setCallbackUrl] = React.useState(defaultCallbackUrl);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  async function refreshStatus() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/integrations/strava/subscription");
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);
      setSub(data.subscription);
      setChecked(true);
      if (data.subscription?.callback_url) {
        setCallbackUrl(data.subscription.callback_url);
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Erreur Strava." });
    } finally {
      setBusy(false);
    }
  }

  async function activate() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/integrations/strava/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callbackUrl: callbackUrl.trim() }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);
      setSub(data.subscription);
      setChecked(true);
      setMsg({ ok: true, text: data.message });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Échec activation." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!sub) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/integrations/strava/subscription?id=${sub.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message);
      setSub(null);
      setMsg({ ok: true, text: data.message });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Échec suppression." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-secondary/25 p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radio className="h-3.5 w-3.5" />
          <span className="font-semibold">Webhook temps réel Strava (Tailscale Funnel)</span>
        </div>
        <div className="flex items-center gap-1.5">
          {checked && (
            <Badge variant={sub ? "success" : "secondary"}>
              {sub ? `Actif (#${sub.id})` : "Inactif"}
            </Badge>
          )}
          <Button variant="ghost" size="sm" onClick={refreshStatus} disabled={busy}>
            <RefreshCw className={`h-3 w-3 ${busy ? "animate-spin" : ""}`} />
            Vérifier
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-end">
        <div className="flex-1 min-w-[220px] space-y-1">
          <Label>URL HTTPS publique (Tailscale Funnel → /api/integrations/strava/webhook)</Label>
          <Input
            placeholder="https://mon-nas.mon-tailnet.ts.net/api/integrations/strava/webhook"
            value={callbackUrl}
            onChange={(e) => setCallbackUrl(e.target.value)}
            disabled={Boolean(sub)}
          />
        </div>
        {sub ? (
          <Button variant="destructive" size="sm" onClick={remove} disabled={busy}>
            <Trash2 className="h-3.5 w-3.5" />
            Supprimer
          </Button>
        ) : (
          <Button size="sm" onClick={activate} disabled={busy || !callbackUrl.startsWith("https://")}>
            Activer le Webhook
          </Button>
        )}
      </div>

      {msg && (
        <p className={msg.ok ? "text-emerald-400 font-medium" : "text-destructive"}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
