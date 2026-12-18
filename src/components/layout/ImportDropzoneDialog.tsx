"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload, CheckCircle2, AlertCircle, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function ImportDropzoneDialog() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function uploadFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setResult(null);
    const messages: string[] = [];
    let allOk = true;

    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch("/api/import", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!data.ok) allOk = false;
        messages.push(`${file.name} : ${data.message}`);
      } catch {
        allOk = false;
        messages.push(`${file.name} : erreur réseau`);
      }
    }

    setResult({ ok: allOk, message: messages.join(" · ") });
    setBusy(false);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Importer séance"
          className="h-9 w-9 p-0 justify-center rounded-lg md:h-8 md:w-full md:px-3 md:justify-start md:border md:border-border md:bg-transparent md:hover:bg-secondary"
        >
          <Upload className="h-[18px] w-[18px] md:h-4 md:w-4 shrink-0" />
          <span className="hidden md:inline">Importer séance</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importer un fichier d&apos;activité</DialogTitle>
          <DialogDescription>
            Formats acceptés : <code>.fit</code> (Coros / Garmin), <code>.fit.gz</code>,{" "}
            <code>.zip</code>, <code>.gpx</code>, <code>.tcx</code>. Rapprochement
            automatique avec une séance planifiée le même jour.
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void uploadFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border p-8 text-center cursor-pointer hover:border-primary/60 hover:bg-secondary/40 transition-colors"
        >
          <FileUp className="h-8 w-8 text-primary" />
          <p className="text-sm font-medium">
            {busy ? "Import en cours..." : "Glisser-déposer ou cliquer pour choisir"}
          </p>
          <p className="text-xs text-muted-foreground">
            Multi-fichiers supporté · Déduplication automatique
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".fit,.gz,.zip,.gpx,.tcx"
            className="hidden"
            onChange={(e) => void uploadFiles(e.target.files)}
          />
        </div>

        {result && (
          <div
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs ${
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
      </DialogContent>
    </Dialog>
  );
}
