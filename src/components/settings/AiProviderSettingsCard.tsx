"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { saveAiProviderSettingsAction } from "@/actions/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const OPENAI_PRESETS = [
  { label: "Groq (gratuit)", url: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { label: "Mistral", url: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
  { label: "OpenRouter", url: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free" },
  { label: "Ollama local", url: "http://host.docker.internal:11434/v1", model: "qwen2.5:14b" },
];

export interface AiSettingsStatus {
  aiProvider: "gemini" | "openai_compat";
  geminiConfigured: boolean;
  geminiKeySource: "settings" | "env" | "none";
  geminiModel: string;
  openaiBaseUrl: string;
  openaiModel: string;
  openaiConfigured: boolean;
}

export function AiProviderSettingsCard({ status }: { status: AiSettingsStatus }) {
  const [provider, setProvider] = React.useState<"gemini" | "openai_compat">(status.aiProvider);
  const [geminiModel, setGeminiModel] = React.useState(status.geminiModel);
  const [geminiKey, setGeminiKey] = React.useState("");
  const [openaiBaseUrl, setOpenaiBaseUrl] = React.useState(status.openaiBaseUrl);
  const [openaiModel, setOpenaiModel] = React.useState(status.openaiModel);
  const [openaiKey, setOpenaiKey] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await saveAiProviderSettingsAction({
      aiProvider: provider,
      geminiModel,
      geminiApiKey: geminiKey.trim() || undefined,
      openaiBaseUrl,
      openaiModel,
      openaiApiKey: openaiKey.trim() || undefined,
    });
    setMsg(res.message);
    if (res.ok) {
      setGeminiKey("");
      setOpenaiKey("");
    }
    setSaving(false);
  }

  const isConfigured =
    provider === "gemini" ? status.geminiConfigured : status.openaiConfigured;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#e2cc8c]" />
          <CardTitle>Fournisseur IA (Coach, Plans IA, Nutrition)</CardTitle>
        </div>
        <Badge variant={isConfigured ? "success" : "warning"}>
          {isConfigured ? "Configuré" : "Clé manquante"}
        </Badge>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3 text-xs">
          <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5">
            <button
              type="button"
              onClick={() => setProvider("gemini")}
              className={cn(
                "rounded px-3 py-1 transition-colors cursor-pointer",
                provider === "gemini" ? "bg-card text-foreground font-medium" : "text-muted-foreground"
              )}
            >
              Google Gemini
            </button>
            <button
              type="button"
              onClick={() => setProvider("openai_compat")}
              className={cn(
                "rounded px-3 py-1 transition-colors cursor-pointer",
                provider === "openai_compat" ? "bg-card text-foreground font-medium" : "text-muted-foreground"
              )}
            >
              OpenAI-compatible (Groq / Mistral / Ollama)
            </button>
          </div>

          {provider === "gemini" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Modèle Gemini (fallback auto sur Flash stables)</Label>
                <NativeSelect value={geminiModel} onChange={(e) => setGeminiModel(e.target.value)}>
                  <option value="gemini-2.5-flash">gemini-2.5-flash (recommandé)</option>
                  <option value="gemini-2.5-flash-lite">gemini-2.5-flash-lite (rapide / haut quota)</option>
                  <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  <option value="gemini-2.0-flash-lite">gemini-2.0-flash-lite</option>
                </NativeSelect>
              </div>
              <div className="space-y-1">
                <Label>Clé API Gemini (optionnel si déjà dans .env)</Label>
                <Input
                  type="password"
                  placeholder="Laisser vide pour garder la clé active"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {OPENAI_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setOpenaiBaseUrl(p.url);
                      setOpenaiModel(p.model);
                    }}
                    className="rounded-md border border-border bg-secondary/40 px-2.5 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>Base URL</Label>
                  <Input value={openaiBaseUrl} onChange={(e) => setOpenaiBaseUrl(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>Modèle</Label>
                  <Input value={openaiModel} onChange={(e) => setOpenaiModel(e.target.value)} required />
                </div>
                <div className="space-y-1">
                  <Label>Clé API (vide pour Ollama local)</Label>
                  <Input
                    type="password"
                    placeholder="gsk_... / clé fournisseur"
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {msg ? (
              <span className="text-emerald-400 font-medium">{msg}</span>
            ) : (
              <span className="text-muted-foreground">
                Les clés API ne sont jamais incluses dans les exports JSON.
              </span>
            )}
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "..." : "Enregistrer IA"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
