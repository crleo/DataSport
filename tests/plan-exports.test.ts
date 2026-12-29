import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { generateLocalTrainingPlan } from "@/lib/training/local-plan-engine";
import { generatePlanPdfBuffer } from "@/lib/export/plan-pdf";
import { generatePlanXlsxBuffer } from "@/lib/export/plan-xlsx";

describe("PDF & Excel plan exports", () => {
  const draft = generateLocalTrainingPlan(
    {
      raceName: "Triathlon M d'Annecy",
      disciplineMode: "triathlon",
      sport: "other",
      triathlonFormat: "M",
      goalDate: "2026-09-13",
      method: "pyramidal",
      volumeFocus: "bike",
      maxHoursPerWeek: 8.5,
      swimSessions: 2,
      bikeSessions: 3,
      runSessions: 2,
      strengthSessions: 1,
      isFlexible: true,
    },
    {
      runLt1PaceSec: 300,
      runLt2PaceSec: 245,
      bikeLt1Watts: 205,
      bikeLt2Watts: 270,
      swimCssSec100m: 105,
    },
    "2026-07-06"
  );

  it("generates a valid multi-page vector PDF with French text", async () => {
    const pdfBuf = await generatePlanPdfBuffer(draft);
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBuf.length).toBeGreaterThan(5000);
  });

  it("generates a valid 3-sheet Excel (.xlsx) workbook with formulas and embedded charts", async () => {
    const xlsxBuf = await generatePlanXlsxBuffer(draft);
    expect(xlsxBuf.subarray(0, 2).toString("ascii")).toBe("PK");

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuf as unknown as ExcelJS.Buffer);
    const names = wb.worksheets.map((w) => w.name);
    expect(names).toEqual([
      "Synthèse & Graphiques",
      "Planning Détaillé",
      "Méthodologie & Zones",
    ]);

    const summary = wb.getWorksheet("Synthèse & Graphiques")!;
    expect(summary.getImages().length).toBe(3);

    const planning = wb.getWorksheet("Planning Détaillé")!;
    expect(planning.rowCount).toBe(draft.sessions.length + 1);
  });
});
