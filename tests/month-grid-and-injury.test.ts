import { describe, expect, it } from "vitest";
import { getMonthGrid } from "@/lib/date";
import { injuryFormSchema } from "@/lib/schemas/injury";

describe("Calendar month grid & injury schema (V2.2)", () => {
  it("generates a Monday-aligned grid covering the entire month", () => {
    const grid = getMonthGrid("2026-12");
    expect(grid.monthKey).toBe("2026-12");
    expect(grid.prevMonth).toBe("2026-11");
    expect(grid.nextMonth).toBe("2027-01");
    expect(grid.weeks.length).toBeGreaterThanOrEqual(4);
    expect(grid.weeks.every((w) => w.length === 7)).toBe(true);
    // Dec 1, 2026 is Tuesday -> grid starts Monday Nov 30, 2026
    expect(grid.startDate).toBe("2026-11-30");
    // Dec 31, 2026 is Thursday -> grid ends Sunday Jan 3, 2027
    expect(grid.endDate).toBe("2027-01-03");
  });

  it("validates injury log form inputs strictly", () => {
    const ok = injuryFormSchema.safeParse({
      date: "2026-12-28",
      bodyPart: "achilles",
      side: "left",
      severity: 3,
      status: "active",
      notes: "Raideur au réveil",
    });
    expect(ok.success).toBe(true);

    const bad = injuryFormSchema.safeParse({
      date: "2026-12-28",
      bodyPart: "achilles",
      severity: 9,
    });
    expect(bad.success).toBe(false);
  });
});
