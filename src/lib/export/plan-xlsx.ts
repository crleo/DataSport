import ExcelJS from "exceljs";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import {
  PURPOSE_META,
  TRAINING_METHOD_DESCRIPTIONS,
  TRAINING_METHOD_LABELS,
  VOLUME_FOCUS_LABELS,
  type RichPlanDraft,
} from "@/lib/training/plan-types";
import { PHASE_LABELS } from "@/lib/training/periodization";
import {
  renderLoadChartPng,
  renderVolumeChartPng,
  renderZoneDistributionChartPng,
} from "./plan-png-charts";

/** Generates a styled multi-tab Excel (.xlsx) workbook with live formulas and embedded charts. */
export async function generatePlanXlsxBuffer(draft: RichPlanDraft): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "DataSport";
  wb.created = new Date();

  const headerFill: ExcelJS.Fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E293B" },
  };
  const headerFont: Partial<ExcelJS.Font> = {
    bold: true,
    color: { argb: "FFFFFFFF" },
    size: 10,
  };

  // --- Sheet 1: Synthèse & Graphiques ---
  const wsSummary = wb.addWorksheet("Synthèse & Graphiques", {
    views: [{ state: "frozen", ySplit: 8 }],
  });

  wsSummary.mergeCells("A1:P1");
  const titleCell = wsSummary.getCell("A1");
  titleCell.value = `PLAN D'ENTRAÎNEMENT : ${draft.planName.toUpperCase()}`;
  titleCell.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  titleCell.fill = headerFill;
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  wsSummary.getRow(1).height = 28;

  wsSummary.getCell("A2").value = "Objectif";
  wsSummary.getCell("B2").value = `${draft.goalDate} (${draft.metadata.totalWeeks} semaines · ${draft.sessions.length} séances)`;
  wsSummary.getCell("A3").value = "Méthodologie";
  wsSummary.getCell("B3").value = `${TRAINING_METHOD_LABELS[draft.metadata.method]} · ${VOLUME_FOCUS_LABELS[draft.metadata.volumeFocus]}`;
  wsSummary.getCell("A4").value = "Zones athlète";
  wsSummary.getCell("B4").value = draft.metadata.zoneReferenceText;
  wsSummary.getCell("A5").value = "But du plan";
  wsSummary.getCell("B5").value = draft.metadata.planObjectiveText;
  wsSummary.getCell("A6").value = "Calibrage";
  wsSummary.getCell("B6").value = draft.metadata.calibrationSummary;
  for (let r = 2; r <= 6; r++) {
    wsSummary.getCell(`A${r}`).font = { bold: true, size: 10 };
    wsSummary.mergeCells(`B${r}:P${r}`);
    wsSummary.getCell(`B${r}`).alignment = { wrapText: true };
  }

  const summaryHeaders = [
    "Sem.",
    "Début",
    "Bloc",
    "Phase",
    "Séances",
    "Course (h)",
    "Vélo (h)",
    "Natation (h)",
    "Renfo (h)",
    "Total (h)",
    "TSS",
    "Z1 (%)",
    "Z2 (%)",
    "Z3 (%)",
    "CTL proj.",
    "TSB proj.",
  ];
  const headerRowIdx = 8;
  const hRow = wsSummary.getRow(headerRowIdx);
  summaryHeaders.forEach((h, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = h;
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
  hRow.height = 22;

  const metrics = draft.metadata.weeklyMetrics;
  const firstDataRow = headerRowIdx + 1;
  metrics.forEach((m, idx) => {
    const rIdx = firstDataRow + idx;
    const row = wsSummary.getRow(rIdx);
    row.values = [
      `S${idx + 1}`,
      m.weekStart,
      m.blockName,
      PHASE_LABELS[m.phase],
      m.sessionCount,
      Math.round((m.bySportMin.run / 60) * 100) / 100,
      Math.round((m.bySportMin.bike / 60) * 100) / 100,
      Math.round((m.bySportMin.swim / 60) * 100) / 100,
      Math.round(((m.bySportMin.strength + m.bySportMin.other) / 60) * 100) / 100,
      { formula: `SUM(F${rIdx}:I${rIdx})`, result: m.totalHours },
      m.totalTss,
      m.zonePct.z1,
      m.zonePct.z2,
      m.zonePct.z3,
      m.projectedCtl,
      m.projectedTsb,
    ];
    row.getCell(10).numFmt = "0.0";
    for (let c = 6; c <= 9; c++) row.getCell(c).numFmt = "0.0";
    if (m.phase === "recovery" || m.phase === "taper") {
      row.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: m.phase === "taper" ? "FFECFDF5" : "FFFFFBEB" },
      };
    }
  });

  const lastDataRow = firstDataRow + Math.max(0, metrics.length - 1);
  if (metrics.length > 0) {
    const totRowIdx = lastDataRow + 1;
    const totRow = wsSummary.getRow(totRowIdx);
    totRow.values = [
      "TOTAL / MOY.",
      "",
      "",
      "",
      { formula: `SUM(E${firstDataRow}:E${lastDataRow})` },
      { formula: `SUM(F${firstDataRow}:F${lastDataRow})` },
      { formula: `SUM(G${firstDataRow}:G${lastDataRow})` },
      { formula: `SUM(H${firstDataRow}:H${lastDataRow})` },
      { formula: `SUM(I${firstDataRow}:I${lastDataRow})` },
      { formula: `SUM(J${firstDataRow}:J${lastDataRow})` },
      { formula: `SUM(K${firstDataRow}:K${lastDataRow})` },
      { formula: `ROUND(AVERAGE(L${firstDataRow}:L${lastDataRow}),0)` },
      { formula: `ROUND(AVERAGE(M${firstDataRow}:M${lastDataRow}),0)` },
      { formula: `ROUND(AVERAGE(N${firstDataRow}:N${lastDataRow}),0)` },
      { formula: `MAX(O${firstDataRow}:O${lastDataRow})` },
      { formula: `P${lastDataRow}` },
    ];
    totRow.font = { bold: true };
    totRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    for (let c = 6; c <= 10; c++) totRow.getCell(c).numFmt = "0.0";

    // Embed 3 high-resolution PNG charts below the table
    const chartRow = totRowIdx + 2;
    const volImg = wb.addImage({
      buffer: renderVolumeChartPng(metrics) as unknown as ExcelJS.Buffer,
      extension: "png",
    });
    const loadImg = wb.addImage({
      buffer: renderLoadChartPng(metrics) as unknown as ExcelJS.Buffer,
      extension: "png",
    });
    const zoneImg = wb.addImage({
      buffer: renderZoneDistributionChartPng(metrics) as unknown as ExcelJS.Buffer,
      extension: "png",
    });

    wsSummary.addImage(volImg, {
      tl: { col: 0, row: chartRow },
      ext: { width: 540, height: 192 },
    });
    wsSummary.addImage(loadImg, {
      tl: { col: 8, row: chartRow },
      ext: { width: 540, height: 192 },
    });
    wsSummary.addImage(zoneImg, {
      tl: { col: 0, row: chartRow + 11 },
      ext: { width: 540, height: 192 },
    });
  }

  wsSummary.columns = [
    { width: 12 },
    { width: 12 },
    { width: 24 },
    { width: 15 },
    { width: 9 },
    { width: 10 },
    { width: 10 },
    { width: 11 },
    { width: 10 },
    { width: 10 },
    { width: 9 },
    { width: 8 },
    { width: 8 },
    { width: 8 },
    { width: 10 },
    { width: 10 },
  ];

  // --- Sheet 2: Planning Détaillé ---
  const wsPlan = wb.addWorksheet("Planning Détaillé", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const planHeaders = [
    "Semaine",
    "Date",
    "Bloc",
    "Sport",
    "Objectif séance",
    "Titre",
    "Durée (min)",
    "TSS",
    "Structure (Z1/Z2/Z3)",
    "Consignes & Zones",
    "Explication pédagogique",
  ];
  const pHead = wsPlan.getRow(1);
  planHeaders.forEach((h, i) => {
    const cell = pHead.getCell(i + 1);
    cell.value = h;
    cell.fill = headerFill;
    cell.font = headerFont;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
  pHead.height = 22;

  const weekOrder = Array.from(new Set(draft.sessions.map((s) => s.weekStart))).sort();
  draft.sessions.forEach((s, idx) => {
    const wNum = weekOrder.indexOf(s.weekStart) + 1;
    const block = draft.blocks.find((b) => s.date >= b.startDate && s.date <= b.endDate);
    const structureText =
      s.structure && s.structure.length > 0
        ? s.structure
            .map((st) =>
              st.type === "repeat"
                ? `${st.repeats}x bloc`
                : `${Math.round((st.durationSec ?? 0) / 60)}' ${st.targetZone}${st.label ? ` (${st.label})` : ""}`
            )
            .join(" + ")
        : "Continu Z1";
    const row = wsPlan.getRow(idx + 2);
    row.values = [
      `S${wNum}`,
      s.date,
      block?.name ?? "",
      SPORT_LABELS[s.sport],
      PURPOSE_META[s.purposeCategory]?.label ?? s.purposeCategory,
      s.title,
      s.plannedDurationMin,
      s.plannedTss,
      structureText,
      s.notes ?? "",
      s.purposeExplanation,
    ];
    row.alignment = { vertical: "top", wrapText: true };
  });

  wsPlan.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(2, draft.sessions.length + 1), column: planHeaders.length },
  };
  wsPlan.columns = [
    { width: 9 },
    { width: 12 },
    { width: 22 },
    { width: 15 },
    { width: 22 },
    { width: 32 },
    { width: 11 },
    { width: 8 },
    { width: 34 },
    { width: 36 },
    { width: 46 },
  ];

  // --- Sheet 3: Méthodologie & Zones ---
  const wsMeta = wb.addWorksheet("Méthodologie & Zones");
  wsMeta.addRow(["Section", "Détail"]);
  wsMeta.getRow(1).fill = headerFill;
  wsMeta.getRow(1).font = headerFont;

  wsMeta.addRow(["Modèle choisi", TRAINING_METHOD_LABELS[draft.metadata.method]]);
  wsMeta.addRow([
    "Principe physiologique",
    TRAINING_METHOD_DESCRIPTIONS[draft.metadata.method],
  ]);
  wsMeta.addRow(["Adaptation au plan", draft.metadata.methodologyExplanation]);
  wsMeta.addRow(["Calibrage historique", draft.metadata.calibrationSummary]);
  wsMeta.addRow(["Zones athlète", draft.metadata.zoneReferenceText]);
  wsMeta.addRow(["", ""]);
  wsMeta.addRow(["Blocs du plan", "Dates & Objectif"]);
  wsMeta.getRow(wsMeta.rowCount).font = { bold: true };
  for (const b of draft.blocks) {
    wsMeta.addRow([
      `${b.name} (${PHASE_LABELS[b.phase]})`,
      `${b.startDate} -> ${b.endDate} (~${b.targetWeeklyTss} TSS/sem) : ${b.objectiveText}`,
    ]);
  }
  wsMeta.addRow(["", ""]);
  wsMeta.addRow(["Catégories de séances", "Rôle dans l'entraînement"]);
  wsMeta.getRow(wsMeta.rowCount).font = { bold: true };
  Object.values(PURPOSE_META).forEach((p) => {
    wsMeta.addRow([p.label, `Badge « ${p.shortLabel} » — utilisé pour structurer la progression.`]);
  });

  wsMeta.columns = [{ width: 28 }, { width: 92 }];
  wsMeta.eachRow((r) => {
    r.alignment = { vertical: "top", wrapText: true };
  });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}
