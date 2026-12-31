"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Plus } from "lucide-react";
import { createInjuryLogAction, updateInjuryStatusAction } from "@/actions/wellness";
import type { InjuryLogRow } from "@/db/schema";
import {
  BODY_PART_LABELS,
  BODY_PART_VALUES,
  INJURY_SIDE_LABELS,
  INJURY_SIDE_VALUES,
  type BodyPart,
  type InjurySide,
} from "@/lib/schemas/injury";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

export function CheckinInjurySection({
  date,
  activeInjuries,
  onChanged,
}: {
  date: string;
  activeInjuries: InjuryLogRow[];
  onChanged: () => void;
}) {
  const [expanded, setExpanded] = React.useState(activeInjuries.length > 0);
  const [bodyPart, setBodyPart] = React.useState<BodyPart>("knee");
  const [side, setSide] = React.useState<InjurySide>("right");
  const [severity, setSeverity] = React.useState<number>(2);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleAdd() {
    setSaving(true);
    const res = await createInjuryLogAction({
      date,
      bodyPart,
      side,
      severity,
      status: severity >= 3 ? "active" : "monitoring",
      notes: notes || null,
    });
    setSaving(false);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) {
      setNotes("");
      onChanged();
    }
  }

  async function handleResolve(id: string) {
    const res = await updateInjuryStatusAction(id, "resolved");
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) onChanged();
  }

  return (
    <div className="rounded-xl border border-border/80 bg-secondary/25 p-3 space-y-2.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-[#df8492]" />
          Douleurs / Gênes ({activeInjuries.length} active{activeInjuries.length > 1 ? "s" : ""})
        </span>
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {expanded && (
        <div className="space-y-3 pt-1">
          {activeInjuries.length > 0 && (
            <div className="space-y-1.5">
              {activeInjuries.map((inj) => (
                <div
                  key={inj.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#df8492]/30 bg-[#df8492]/10 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">
                      {BODY_PART_LABELS[inj.bodyPart]} · {INJURY_SIDE_LABELS[inj.side]} ({inj.severity}/5)
                    </p>
                    {inj.notes && (
                      <p className="text-[10px] text-muted-foreground truncate">{inj.notes}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleResolve(inj.id)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#80c4a8]/40 bg-[#80c4a8]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2a7b5c] dark:text-[#80c4a8] cursor-pointer"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Résolue
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 border-t border-border/60 pt-2">
            <Label>Signaler une gêne</Label>
            <div className="flex flex-wrap gap-1">
              {BODY_PART_VALUES.map((bp) => (
                <button
                  key={bp}
                  type="button"
                  onClick={() => setBodyPart(bp)}
                  className={`rounded-lg border px-2 py-1 text-[10.5px] font-medium cursor-pointer ${
                    bodyPart === bp
                      ? "border-[#df8492] bg-[#df8492]/20 text-foreground font-semibold"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {BODY_PART_LABELS[bp]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Côté</Label>
                <div className="grid grid-cols-2 gap-1">
                  {INJURY_SIDE_VALUES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSide(s)}
                      className={`rounded-lg border py-1 text-[10px] font-medium cursor-pointer ${
                        side === s
                          ? "border-[#c4b5fd] bg-[#c4b5fd]/20 text-foreground font-semibold"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {INJURY_SIDE_LABELS[s]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label>Intensité (1–5)</Label>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSeverity(n)}
                      className={`h-7 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        severity === n
                          ? n >= 4
                            ? "border-[#df8492] bg-[#df8492] text-white"
                            : "border-[#ebe0a8] bg-[#ebe0a8] text-[#14121d]"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-1.5">
              <Input
                placeholder="Précision (ex: tiraillement en descente)..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => void handleAdd()}
                className="shrink-0 h-8"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
