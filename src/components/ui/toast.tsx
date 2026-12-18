"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type Listener = (item: ToastItem) => void;
const listeners = new Set<Listener>();
let nextId = 1;

export function showToast(message: string, tone: ToastTone = "success") {
  const item: ToastItem = { id: nextId++, message, tone };
  for (const fn of listeners) fn(item);
}

export function ToastViewport() {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    const onAdd: Listener = (item) => {
      setItems((prev) => [...prev.slice(-2), item]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, 3200);
    };
    listeners.add(onAdd);
    return () => {
      listeners.delete(onAdd);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center gap-2 px-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 md:items-end md:right-6 md:left-auto"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className={`ds-fade-up pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg ${
            t.tone === "success"
              ? "border-emerald-500/40 bg-card text-emerald-600 dark:text-emerald-300"
              : t.tone === "error"
                ? "border-rose-500/40 bg-card text-rose-600 dark:text-rose-300"
                : "border-sky-500/40 bg-card text-sky-600 dark:text-sky-300"
          }`}
        >
          {t.tone === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : t.tone === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <Info className="h-4 w-4 shrink-0" />
          )}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
