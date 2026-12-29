import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import {
  PURPOSE_META,
  TRAINING_METHOD_LABELS,
  VOLUME_FOCUS_LABELS,
  type RichPlanDraft,
  type WeeklyPlanMetric,
} from "@/lib/training/plan-types";
import { PHASE_LABELS } from "@/lib/training/periodization";

/** Sanitizes Unicode characters unsupported by PDF WinAnsi standard fonts. */
function cleanPdfText(input: string): string {
  return input
    .replace(/→/g, "->")
    .replace(/[–—]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/…/g, "...")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/≈/g, "~")
    .replace(/œ/g, "oe")
    .replace(/Œ/g, "OE")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const safe = cleanPdfText(text).replace(/\s+/g, " ").trim();
  if (!safe) return [];
  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawVectorVolumeChart(
  page: PDFPage,
  font: PDFFont,
  bold: PDFFont,
  metrics: WeeklyPlanMetric[],
  box: { x: number; y: number; w: number; h: number }
) {
  page.drawRectangle({
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    color: rgb(0.98, 0.985, 0.995),
    borderColor: rgb(0.86, 0.89, 0.93),
    borderWidth: 0.7,
  });
  page.drawText(cleanPdfText("Volume hebdomadaire par sport (h)"), {
    x: box.x + 8,
    y: box.y + box.h - 14,
    size: 8.5,
    font: bold,
    color: rgb(0.12, 0.16, 0.24),
  });

  const padL = 24;
  const padR = 8;
  const padB = 18;
  const padT = 22;
  const plotW = box.w - padL - padR;
  const plotH = box.h - padB - padT;
  const maxH = Math.ceil(Math.max(2, ...metrics.map((m) => m.totalHours)) * 1.15);

  for (let i = 0; i <= 3; i++) {
    const yy = box.y + padB + (plotH * i) / 3;
    page.drawLine({
      start: { x: box.x + padL, y: yy },
      end: { x: box.x + box.w - padR, y: yy },
      thickness: 0.4,
      color: rgb(0.88, 0.9, 0.93),
    });
    page.drawText(`${Math.round((maxH * i) / 3)}h`, {
      x: box.x + 4,
      y: yy - 3,
      size: 6.5,
      font,
      color: rgb(0.42, 0.48, 0.56),
    });
  }

  const slotW = plotW / Math.max(1, metrics.length);
  const barW = Math.max(4, Math.min(18, slotW * 0.65));

  metrics.forEach((m, i) => {
    const bx = box.x + padL + i * slotW + (slotW - barW) / 2;
    let cy = box.y + padB;
    const stacks: Array<[number, ReturnType<typeof rgb>]> = [
      [m.bySportMin.run / 60, rgb(0.06, 0.72, 0.51)],
      [m.bySportMin.bike / 60, rgb(0.05, 0.65, 0.91)],
      [m.bySportMin.swim / 60, rgb(0.02, 0.71, 0.83)],
      [(m.bySportMin.strength + m.bySportMin.other) / 60, rgb(0.65, 0.54, 0.98)],
    ];
    for (const [hrs, col] of stacks) {
      if (hrs <= 0) continue;
      const bh = (hrs / maxH) * plotH;
      page.drawRectangle({ x: bx, y: cy, width: barW, height: bh, color: col });
      cy += bh;
    }
    if (metrics.length <= 12 || i % 2 === 0) {
      page.drawText(`S${i + 1}`, {
        x: bx,
        y: box.y + 6,
        size: 6,
        font,
        color: rgb(0.42, 0.48, 0.56),
      });
    }
  });
}

function drawVectorLoadChart(
  page: PDFPage,
  font: PDFFont,
  bold: PDFFont,
  metrics: WeeklyPlanMetric[],
  box: { x: number; y: number; w: number; h: number }
) {
  page.drawRectangle({
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    color: rgb(0.98, 0.985, 0.995),
    borderColor: rgb(0.86, 0.89, 0.93),
    borderWidth: 0.7,
  });
  page.drawText(cleanPdfText("Charge hebdo (TSS) & Projection CTL / ATL"), {
    x: box.x + 8,
    y: box.y + box.h - 14,
    size: 8.5,
    font: bold,
    color: rgb(0.12, 0.16, 0.24),
  });

  const padL = 26;
  const padR = 8;
  const padB = 18;
  const padT = 22;
  const plotW = box.w - padL - padR;
  const plotH = box.h - padB - padT;
  const maxTss = Math.ceil(Math.max(120, ...metrics.map((m) => m.totalTss)) / 50) * 50;
  const maxCtl = Math.max(40, ...metrics.map((m) => Math.max(m.projectedCtl, m.projectedAtl))) * 1.2;

  for (let i = 0; i <= 3; i++) {
    const yy = box.y + padB + (plotH * i) / 3;
    page.drawLine({
      start: { x: box.x + padL, y: yy },
      end: { x: box.x + box.w - padR, y: yy },
      thickness: 0.4,
      color: rgb(0.88, 0.9, 0.93),
    });
    page.drawText(`${Math.round((maxTss * i) / 3)}`, {
      x: box.x + 4,
      y: yy - 3,
      size: 6,
      font,
      color: rgb(0.42, 0.48, 0.56),
    });
  }

  const slotW = plotW / Math.max(1, metrics.length);
  const barW = Math.max(4, Math.min(16, slotW * 0.52));
  const ctlPts: Array<{ x: number; y: number }> = [];
  const atlPts: Array<{ x: number; y: number }> = [];

  metrics.forEach((m, i) => {
    const cx = box.x + padL + i * slotW + slotW / 2;
    const bh = (m.totalTss / maxTss) * plotH;
    page.drawRectangle({
      x: cx - barW / 2,
      y: box.y + padB,
      width: barW,
      height: bh,
      color: rgb(0.75, 0.8, 0.87),
    });
    ctlPts.push({ x: cx, y: box.y + padB + (m.projectedCtl / maxCtl) * plotH });
    atlPts.push({ x: cx, y: box.y + padB + (m.projectedAtl / maxCtl) * plotH });

    if (metrics.length <= 12 || i % 2 === 0) {
      page.drawText(`S${i + 1}`, {
        x: cx - 5,
        y: box.y + 6,
        size: 6,
        font,
        color: rgb(0.42, 0.48, 0.56),
      });
    }
  });

  for (let i = 1; i < ctlPts.length; i++) {
    page.drawLine({
      start: ctlPts[i - 1],
      end: ctlPts[i],
      thickness: 1.5,
      color: rgb(0.14, 0.39, 0.92),
    });
    page.drawLine({
      start: atlPts[i - 1],
      end: atlPts[i],
      thickness: 1.1,
      color: rgb(0.92, 0.35, 0.05),
    });
  }
}

function drawVectorZonesChart(
  page: PDFPage,
  font: PDFFont,
  bold: PDFFont,
  metrics: WeeklyPlanMetric[],
  box: { x: number; y: number; w: number; h: number }
) {
  page.drawRectangle({
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    color: rgb(0.98, 0.985, 0.995),
    borderColor: rgb(0.86, 0.89, 0.93),
    borderWidth: 0.7,
  });
  page.drawText(cleanPdfText("Répartition des zones Z1 (vert) / Z2 (ambre) / Z3 (rouge) en %"), {
    x: box.x + 8,
    y: box.y + box.h - 14,
    size: 8.5,
    font: bold,
    color: rgb(0.12, 0.16, 0.24),
  });

  const padL = 26;
  const padR = 8;
  const padB = 18;
  const padT = 22;
  const plotW = box.w - padL - padR;
  const plotH = box.h - padB - padT;
  const slotW = plotW / Math.max(1, metrics.length);
  const barW = Math.max(5, Math.min(20, slotW * 0.65));

  metrics.forEach((m, i) => {
    const bx = box.x + padL + i * slotW + (slotW - barW) / 2;
    let cy = box.y + padB;
    const z1H = (m.zonePct.z1 / 100) * plotH;
    const z2H = (m.zonePct.z2 / 100) * plotH;
    const z3H = (m.zonePct.z3 / 100) * plotH;
    page.drawRectangle({ x: bx, y: cy, width: barW, height: z1H, color: rgb(0.13, 0.77, 0.37) });
    cy += z1H;
    page.drawRectangle({ x: bx, y: cy, width: barW, height: z2H, color: rgb(0.96, 0.62, 0.04) });
    cy += z2H;
    page.drawRectangle({ x: bx, y: cy, width: barW, height: z3H, color: rgb(0.95, 0.25, 0.37) });

    if (metrics.length <= 16 || i % 2 === 0) {
      page.drawText(`S${i + 1}`, {
        x: bx,
        y: box.y + 6,
        size: 6,
        font,
        color: rgb(0.42, 0.48, 0.56),
      });
    }
  });
}

/** Generates a complete multi-page A4 vector PDF for any training plan draft or saved plan. */
export async function generatePlanPdfBuffer(draft: RichPlanDraft): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4
  const PAGE_H = 841.89;
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 18) {
      page = doc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    }
  };

  // Header Banner
  page.drawRectangle({
    x: MARGIN,
    y: y - 54,
    width: CONTENT_W,
    height: 54,
    color: rgb(0.09, 0.13, 0.22),
  });
  page.drawText(cleanPdfText(draft.planName), {
    x: MARGIN + 14,
    y: y - 24,
    size: 15,
    font: bold,
    color: rgb(1, 1, 1),
  });
  const subtitle = [
    `Objectif : ${draft.goalDate}`,
    `${draft.metadata.totalWeeks} semaines`,
    `${draft.sessions.length} séances`,
    `Modèle : ${TRAINING_METHOD_LABELS[draft.metadata.method]}`,
    VOLUME_FOCUS_LABELS[draft.metadata.volumeFocus],
  ].join("  |  ");
  page.drawText(cleanPdfText(subtitle), {
    x: MARGIN + 14,
    y: y - 42,
    size: 8.5,
    font,
    color: rgb(0.78, 0.85, 0.94),
  });
  y -= 68;

  // Objective & Methodology sections
  const drawInfoBox = (title: string, body: string) => {
    const lines = wrapText(body, font, 8.5, CONTENT_W - 18);
    const boxH = 22 + lines.length * 11.5;
    ensureSpace(boxH + 8);
    page.drawRectangle({
      x: MARGIN,
      y: y - boxH,
      width: CONTENT_W,
      height: boxH,
      color: rgb(0.97, 0.98, 0.99),
      borderColor: rgb(0.87, 0.9, 0.94),
      borderWidth: 0.6,
    });
    page.drawText(cleanPdfText(title), {
      x: MARGIN + 9,
      y: y - 13,
      size: 9,
      font: bold,
      color: rgb(0.1, 0.15, 0.25),
    });
    lines.forEach((line, idx) => {
      page.drawText(line, {
        x: MARGIN + 9,
        y: y - 25 - idx * 11.5,
        size: 8.5,
        font,
        color: rgb(0.22, 0.27, 0.35),
      });
    });
    y -= boxH + 8;
  };

  drawInfoBox("But du plan & Objectif", draft.metadata.planObjectiveText);
  drawInfoBox(
    "Méthodologie & Calibrage",
    `${draft.metadata.methodologyExplanation} ${draft.metadata.calibrationSummary}`
  );
  drawInfoBox("Zones physiologiques de référence", draft.metadata.zoneReferenceText);

  // Vector Charts
  const metrics = draft.metadata.weeklyMetrics;
  if (metrics.length > 0) {
    ensureSpace(275);
    const halfW = (CONTENT_W - 10) / 2;
    drawVectorVolumeChart(page, font, bold, metrics, {
      x: MARGIN,
      y: y - 130,
      w: halfW,
      h: 130,
    });
    drawVectorLoadChart(page, font, bold, metrics, {
      x: MARGIN + halfW + 10,
      y: y - 130,
      w: halfW,
      h: 130,
    });
    y -= 140;

    drawVectorZonesChart(page, font, bold, metrics, {
      x: MARGIN,
      y: y - 115,
      w: CONTENT_W,
      h: 115,
    });
    y -= 128;
  }

  // Blocks summary
  ensureSpace(40);
  page.drawText(cleanPdfText("Découpage en blocs d'entraînement"), {
    x: MARGIN,
    y: y - 12,
    size: 11,
    font: bold,
    color: rgb(0.09, 0.13, 0.22),
  });
  y -= 20;

  for (const b of draft.blocks) {
    const lines = wrapText(b.objectiveText, font, 8, CONTENT_W - 14);
    const h = 18 + lines.length * 10.5;
    ensureSpace(h + 5);
    page.drawRectangle({
      x: MARGIN,
      y: y - h,
      width: CONTENT_W,
      height: h,
      color: rgb(0.985, 0.99, 1),
      borderColor: rgb(0.86, 0.89, 0.94),
      borderWidth: 0.5,
    });
    page.drawText(
      cleanPdfText(
        `${b.name} (${PHASE_LABELS[b.phase]})  |  ${b.startDate} -> ${b.endDate}  |  ~${b.targetWeeklyTss} TSS/sem`
      ),
      {
        x: MARGIN + 7,
        y: y - 11,
        size: 8.5,
        font: bold,
        color: rgb(0.14, 0.2, 0.32),
      }
    );
    lines.forEach((l, idx) => {
      page.drawText(l, {
        x: MARGIN + 7,
        y: y - 22 - idx * 10.5,
        size: 8,
        font,
        color: rgb(0.32, 0.38, 0.48),
      });
    });
    y -= h + 5;
  }

  // Detailed week-by-week schedule
  page = doc.addPage([PAGE_W, PAGE_H]);
  y = PAGE_H - MARGIN;
  page.drawText(cleanPdfText("Planning détaillé semaine par semaine"), {
    x: MARGIN,
    y: y - 12,
    size: 12,
    font: bold,
    color: rgb(0.09, 0.13, 0.22),
  });
  y -= 24;

  const byWeek = new Map<string, typeof draft.sessions>();
  for (const s of draft.sessions) {
    const arr = byWeek.get(s.weekStart) ?? [];
    arr.push(s);
    byWeek.set(s.weekStart, arr);
  }
  const sortedWeeks = Array.from(byWeek.entries()).sort(([a], [b]) => a.localeCompare(b));

  sortedWeeks.forEach(([weekStart, weekSessions], wIdx) => {
    const metric = metrics[wIdx];
    const headerText = metric
      ? `Semaine ${wIdx + 1} (${weekStart})  -  ${metric.blockName}  |  ${metric.totalHours} h  |  ${metric.totalTss} TSS  |  Z1 ${metric.zonePct.z1}% / Z2 ${metric.zonePct.z2}% / Z3 ${metric.zonePct.z3}%`
      : `Semaine ${wIdx + 1} (${weekStart})`;

    ensureSpace(56);
    page.drawRectangle({
      x: MARGIN,
      y: y - 18,
      width: CONTENT_W,
      height: 18,
      color: rgb(0.14, 0.2, 0.32),
    });
    page.drawText(cleanPdfText(headerText), {
      x: MARGIN + 8,
      y: y - 12.5,
      size: 8,
      font: bold,
      color: rgb(1, 1, 1),
    });
    y -= 22;

    for (const s of weekSessions) {
      const purpose = PURPOSE_META[s.purposeCategory]?.shortLabel ?? s.purposeCategory;
      const explainLines = wrapText(
        `But : ${s.purposeExplanation}${s.notes ? ` | Consignes : ${s.notes}` : ""}`,
        font,
        7.5,
        CONTENT_W - 16
      );
      const rowH = 16 + explainLines.length * 9.5;
      ensureSpace(rowH + 4);

      page.drawRectangle({
        x: MARGIN,
        y: y - rowH,
        width: CONTENT_W,
        height: rowH,
        color: rgb(0.99, 0.995, 1),
        borderColor: rgb(0.89, 0.91, 0.95),
        borderWidth: 0.4,
      });

      const titleLine = `[${SPORT_LABELS[s.sport]} - ${purpose}]  ${s.title}  (${s.plannedDurationMin} min | ${s.plannedTss} TSS)`;
      page.drawText(cleanPdfText(titleLine), {
        x: MARGIN + 8,
        y: y - 11,
        size: 8.2,
        font: bold,
        color: rgb(0.12, 0.16, 0.24),
      });

      explainLines.forEach((l, li) => {
        page.drawText(l, {
          x: MARGIN + 8,
          y: y - 21 - li * 9.5,
          size: 7.5,
          font,
          color: rgb(0.32, 0.38, 0.48),
        });
      });
      y -= rowH + 3;
    }
    y -= 6;
  });

  // Page numbers
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      cleanPdfText(`DataSport - ${draft.planName}   |   Page ${idx + 1} / ${pages.length}`),
      {
        x: MARGIN,
        y: 16,
        size: 7.5,
        font,
        color: rgb(0.5, 0.56, 0.64),
      }
    );
  });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
