import zlib from "node:zlib";
import type { WeeklyPlanMetric } from "@/lib/training/plan-types";

type Rgba = [number, number, number, number];

// Minimal crisp 5x7 ASCII bitmap font (uppercase, digits, punctuation)
const FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

class PixelCanvas {
  readonly width: number;
  readonly height: number;
  private readonly data: Uint8Array;

  constructor(width: number, height: number, bg: Rgba = [255, 255, 255, 255]) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
    this.fillRect(0, 0, width, height, bg);
  }

  setPixel(x: number, y: number, color: Rgba) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 4;
    this.data[idx] = color[0];
    this.data[idx + 1] = color[1];
    this.data[idx + 2] = color[2];
    this.data[idx + 3] = color[3];
  }

  fillRect(x: number, y: number, w: number, h: number, color: Rgba) {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * this.width + px) * 4;
        this.data[idx] = color[0];
        this.data[idx + 1] = color[1];
        this.data[idx + 2] = color[2];
        this.data[idx + 3] = color[3];
      }
    }
  }

  drawLine(x0: number, y0: number, x1: number, y1: number, color: Rgba, thickness = 1) {
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const steps = Math.max(1, Math.ceil(Math.max(dx, dy)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      if (thickness <= 1) {
        this.setPixel(px, py, color);
      } else {
        this.fillRect(px - thickness / 2, py - thickness / 2, thickness, thickness, color);
      }
    }
  }

  drawText(text: string, x: number, y: number, color: Rgba, scale = 1) {
    const norm = text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase();
    let cx = Math.round(x);
    for (const ch of norm) {
      const glyph = FONT_5X7[ch] ?? FONT_5X7[" "];
      for (let r = 0; r < glyph.length; r++) {
        for (let c = 0; c < glyph[r].length; c++) {
          if (glyph[r][c] === "1") {
            this.fillRect(cx + c * scale, y + r * scale, scale, scale, color);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  toPngBuffer(): Buffer {
    const raw = Buffer.alloc(this.height * (1 + this.width * 4));
    for (let y = 0; y < this.height; y++) {
      const rowStart = y * (1 + this.width * 4);
      raw[rowStart] = 0; // filter None
      raw.set(
        this.data.subarray(y * this.width * 4, (y + 1) * this.width * 4),
        rowStart + 1
      );
    }
    const idat = zlib.deflateSync(raw, { level: 6 });

    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    return Buffer.concat([
      signature,
      makePngChunk("IHDR", ihdr),
      makePngChunk("IDAT", idat),
      makePngChunk("IEND", Buffer.alloc(0)),
    ]);
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const C_BG: Rgba = [250, 251, 253, 255];
const C_BORDER: Rgba = [226, 232, 240, 255];
const C_GRID: Rgba = [235, 240, 245, 255];
const C_TEXT: Rgba = [30, 41, 59, 255];
const C_MUTED: Rgba = [100, 116, 139, 255];
const C_RUN: Rgba = [16, 185, 129, 255];
const C_BIKE: Rgba = [14, 165, 233, 255];
const C_SWIM: Rgba = [6, 182, 212, 255];
const C_STR: Rgba = [167, 139, 250, 255];
const C_TSS: Rgba = [148, 163, 184, 255];
const C_CTL: Rgba = [37, 99, 235, 255];
const C_ATL: Rgba = [234, 88, 12, 255];
const C_Z1: Rgba = [34, 197, 94, 255];
const C_Z2: Rgba = [245, 158, 11, 255];
const C_Z3: Rgba = [244, 63, 94, 255];

function drawChartFrame(
  canvas: PixelCanvas,
  title: string,
  maxVal: number,
  unit: string,
  legend: Array<{ label: string; color: Rgba }>
) {
  const W = canvas.width;
  const H = canvas.height;
  // Border
  canvas.drawLine(0, 0, W - 1, 0, C_BORDER);
  canvas.drawLine(0, H - 1, W - 1, H - 1, C_BORDER);
  canvas.drawLine(0, 0, 0, H - 1, C_BORDER);
  canvas.drawLine(W - 1, 0, W - 1, H - 1, C_BORDER);

  canvas.drawText(title, 16, 14, C_TEXT, 2);

  // Legend top-right
  let lx = W - 16;
  for (let i = legend.length - 1; i >= 0; i--) {
    const item = legend[i];
    const tw = item.label.length * 6 + 18;
    lx -= tw;
    canvas.fillRect(lx, 17, 10, 10, item.color);
    canvas.drawText(item.label, lx + 14, 18, C_MUTED, 1);
  }

  const plotTop = 44;
  const plotBottom = H - 32;
  const plotLeft = 52;
  const plotRight = W - 18;

  for (let step = 0; step <= 4; step++) {
    const frac = step / 4;
    const y = plotBottom - frac * (plotBottom - plotTop);
    canvas.drawLine(plotLeft, y, plotRight, y, C_GRID);
    const val = Math.round(maxVal * frac * 10) / 10;
    canvas.drawText(`${val}${unit}`, 8, y - 3, C_MUTED, 1);
  }
  canvas.drawLine(plotLeft, plotTop, plotLeft, plotBottom, C_BORDER);
  canvas.drawLine(plotLeft, plotBottom, plotRight, plotBottom, C_BORDER);

  return { plotTop, plotBottom, plotLeft, plotRight };
}

/** 1. Stacked weekly volume chart (hours by sport) as PNG Buffer. */
export function renderVolumeChartPng(metrics: WeeklyPlanMetric[]): Buffer {
  const canvas = new PixelCanvas(760, 270, C_BG);
  const maxH = Math.max(2, ...metrics.map((m) => m.totalHours)) * 1.15;
  const { plotTop, plotBottom, plotLeft, plotRight } = drawChartFrame(
    canvas,
    "VOLUME HEBDO PAR SPORT (H)",
    Math.ceil(maxH),
    "H",
    [
      { label: "COURSE", color: C_RUN },
      { label: "VELO", color: C_BIKE },
      { label: "NAT", color: C_SWIM },
      { label: "RENFO", color: C_STR },
    ]
  );

  const count = Math.max(1, metrics.length);
  const slotW = (plotRight - plotLeft) / count;
  const barW = Math.max(8, Math.min(34, slotW * 0.68));
  const plotH = plotBottom - plotTop;
  const scaleMax = Math.ceil(maxH);

  metrics.forEach((m, i) => {
    const bx = plotLeft + i * slotW + (slotW - barW) / 2;
    let curY = plotBottom;
    const parts: Array<[number, Rgba]> = [
      [m.bySportMin.run / 60, C_RUN],
      [m.bySportMin.bike / 60, C_BIKE],
      [m.bySportMin.swim / 60, C_SWIM],
      [(m.bySportMin.strength + m.bySportMin.other) / 60, C_STR],
    ];
    for (const [hrs, col] of parts) {
      if (hrs <= 0) continue;
      const h = (hrs / scaleMax) * plotH;
      canvas.fillRect(bx, curY - h, barW, h, col);
      curY -= h;
    }
    if (count <= 14 || i % 2 === 0) {
      canvas.drawText(`S${i + 1}`, bx + Math.max(0, barW / 2 - 7), plotBottom + 8, C_MUTED, 1);
    }
  });

  return canvas.toPngBuffer();
}

/** 2. Weekly TSS bars + CTL/ATL curves as PNG Buffer. */
export function renderLoadChartPng(metrics: WeeklyPlanMetric[]): Buffer {
  const canvas = new PixelCanvas(760, 270, C_BG);
  const maxTss = Math.max(100, ...metrics.map((m) => m.totalTss)) * 1.15;
  const maxCtl = Math.max(40, ...metrics.map((m) => Math.max(m.projectedCtl, m.projectedAtl))) * 1.25;
  const { plotTop, plotBottom, plotLeft, plotRight } = drawChartFrame(
    canvas,
    "CHARGE HEBDO (TSS) + CTL / ATL",
    Math.ceil(maxTss / 50) * 50,
    "",
    [
      { label: "TSS", color: C_TSS },
      { label: "CTL", color: C_CTL },
      { label: "ATL", color: C_ATL },
    ]
  );

  const count = Math.max(1, metrics.length);
  const slotW = (plotRight - plotLeft) / count;
  const barW = Math.max(8, Math.min(30, slotW * 0.56));
  const plotH = plotBottom - plotTop;
  const scaleTss = Math.ceil(maxTss / 50) * 50;

  const ctlPts: Array<[number, number]> = [];
  const atlPts: Array<[number, number]> = [];

  metrics.forEach((m, i) => {
    const cx = plotLeft + i * slotW + slotW / 2;
    const h = (m.totalTss / scaleTss) * plotH;
    canvas.fillRect(cx - barW / 2, plotBottom - h, barW, h, C_TSS);

    ctlPts.push([cx, plotBottom - (m.projectedCtl / maxCtl) * plotH]);
    atlPts.push([cx, plotBottom - (m.projectedAtl / maxCtl) * plotH]);

    if (count <= 14 || i % 2 === 0) {
      canvas.drawText(`S${i + 1}`, cx - 7, plotBottom + 8, C_MUTED, 1);
    }
  });

  for (let i = 1; i < ctlPts.length; i++) {
    canvas.drawLine(ctlPts[i - 1][0], ctlPts[i - 1][1], ctlPts[i][0], ctlPts[i][1], C_CTL, 3);
    canvas.drawLine(atlPts[i - 1][0], atlPts[i - 1][1], atlPts[i][0], atlPts[i][1], C_ATL, 2);
  }

  return canvas.toPngBuffer();
}

/** 3. Weekly 3-zone intensity distribution (Z1/Z2/Z3 %) as PNG Buffer. */
export function renderZoneDistributionChartPng(metrics: WeeklyPlanMetric[]): Buffer {
  const canvas = new PixelCanvas(760, 270, C_BG);
  const { plotTop, plotBottom, plotLeft, plotRight } = drawChartFrame(
    canvas,
    "REPARTITION DES ZONES Z1 / Z2 / Z3 (%)",
    100,
    "%",
    [
      { label: "Z1 EASY", color: C_Z1 },
      { label: "Z2 SEUIL", color: C_Z2 },
      { label: "Z3 VMA", color: C_Z3 },
    ]
  );

  const count = Math.max(1, metrics.length);
  const slotW = (plotRight - plotLeft) / count;
  const barW = Math.max(8, Math.min(34, slotW * 0.68));
  const plotH = plotBottom - plotTop;

  metrics.forEach((m, i) => {
    const bx = plotLeft + i * slotW + (slotW - barW) / 2;
    let curY = plotBottom;
    const z1H = (m.zonePct.z1 / 100) * plotH;
    const z2H = (m.zonePct.z2 / 100) * plotH;
    const z3H = (m.zonePct.z3 / 100) * plotH;

    canvas.fillRect(bx, curY - z1H, barW, z1H, C_Z1);
    curY -= z1H;
    canvas.fillRect(bx, curY - z2H, barW, z2H, C_Z2);
    curY -= z2H;
    canvas.fillRect(bx, curY - z3H, barW, z3H, C_Z3);

    if (count <= 14 || i % 2 === 0) {
      canvas.drawText(`S${i + 1}`, bx + Math.max(0, barW / 2 - 7), plotBottom + 8, C_MUTED, 1);
    }
  });

  return canvas.toPngBuffer();
}
