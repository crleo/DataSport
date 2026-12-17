"use client";

import * as React from "react";
import { Check, Copy, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function IosShortcutCard({
  appBaseUrl,
  importKeyConfigured,
}: {
  appBaseUrl: string;
  importKeyConfigured: boolean;
}) {
  const [copied, setCopied] = React.useState(false);
  const endpointUrl = `${appBaseUrl.replace(/\/$/, "")}/api/import`;

  async function copyUrl() {
    await navigator.clipboard.writeText(endpointUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="rounded-xl border border-border bg-secondary/25 p-3.5 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4" />
          <span className="font-semibold">Raccourci iOS — Import Coros (.fit)</span>
        </div>
        <Badge variant={importKeyConfigured ? "success" : "warning"}>
          {importKeyConfigured ? "IMPORT_API_KEY active" : "À définir (.env)"}
        </Badge>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-border bg-background/70 px-2.5 py-1.5">
        <code className="flex-1 truncate text-[11px]">{endpointUrl}</code>
        <Button type="button" variant="ghost" size="sm" onClick={copyUrl}>
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copié" : "Copier"}
        </Button>
      </div>

      <ol className="list-decimal pl-4 space-y-1 text-[11px] text-muted-foreground">
        <li>
          Dans l&apos;app <strong>Raccourcis iOS</strong>, crée un raccourci{" "}
          <em>« Envoyer vers DataSport »</em> et active <strong>Afficher dans la feuille de partage</strong> (Fichiers).
        </li>
        <li>
          Ajoute l&apos;action <strong>Obtenir le contenu de l&apos;URL</strong> → URL ci-dessus, méthode{" "}
          <strong>POST</strong>.
        </li>
        <li>
          En-tête : <code>X-API-Key</code> = valeur de <code>IMPORT_API_KEY</code> (dans <code>.env</code>).
        </li>
        <li>
          Corps de la requête : <strong>Formulaire</strong> (clé <code>file</code> = <em>Entrée du raccourci</em>) ou{" "}
          <strong>Fichier</strong> (= <em>Entrée du raccourci</em>).
        </li>
        <li>
          Ajoute <strong>Obtenir la valeur du dictionnaire</strong> pour la clé <code>message</code> →{" "}
          <strong>Afficher la notification</strong>. Depuis l&apos;app <strong>COROS</strong> : Activité → Exporter{" "}
          <code>.fit</code> → Partager → <em>Envoyer vers DataSport</em>.
        </li>
      </ol>
    </div>
  );
}
