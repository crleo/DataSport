import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "0m";
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

export function formatPace(secPerKm: number | null | undefined): string {
  if (!secPerKm || secPerKm <= 0 || !Number.isFinite(secPerKm)) return "—";
  const rounded = Math.round(secPerKm);
  const min = Math.floor(rounded / 60);
  const sec = rounded % 60;
  return `${min}:${String(sec).padStart(2, "0")}/km`;
}

export function formatSwimPace(secPer100m: number | null | undefined): string {
  if (!secPer100m || secPer100m <= 0) return "—";
  const rounded = Math.round(secPer100m);
  const min = Math.floor(rounded / 60);
  const sec = rounded % 60;
  return `${min}:${String(sec).padStart(2, "0")}/100m`;
}

/** Formats seconds as `m:ss` (without unit suffix) for ergonomic form inputs. */
export function formatPaceInput(totalSec: number | null | undefined): string {
  if (!totalSec || totalSec <= 0 || !Number.isFinite(totalSec)) return "";
  const rounded = Math.round(totalSec);
  const min = Math.floor(rounded / 60);
  const sec = rounded % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

/** Parses `m:ss`, `m'ss`, `m.ss` or raw integer seconds into total seconds. */
export function parsePaceInput(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".").replace("'", ":");
  if (!cleaned) return null;
  if (cleaned.includes(":")) {
    const [mStr, sStr] = cleaned.split(":");
    const m = Number(mStr);
    const s = Number(sStr);
    if (!Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0 || s >= 60) {
      return null;
    }
    return Math.round(m * 60 + s);
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

/** Formats seconds as clock string `1h29'30` or `39'45`. */
export function formatRaceClock(totalSec: number | null | undefined): string {
  if (!totalSec || !Number.isFinite(totalSec) || totalSec <= 0) return "—";
  const s = Math.round(totalSec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}h${String(m).padStart(2, "0")}'${String(sec).padStart(2, "0")}`
    : `${m}'${String(sec).padStart(2, "0")}`;
}
