/**
 * Khổ giấy của mẫu in (cột `paperSize`, chuỗi). Bản in dàn theo khổ này, máy in
 * nhận đúng khổ này (không dàn lại theo máy in).
 *
 * - `A4` / `A5` / `A6`: giấy tờ.
 * - `K<n>`: giấy cuộn rộng n mm (K58, K80, K76…), dài theo nội dung phiếu.
 * - `<rộng>x<cao>`: khổ tự nhập (mm), vd `100x150`.
 *
 * Trống hoặc khổ lạ → A5 (như trước). App mobile đọc cùng quy ước này
 * (pos-hisweetie-mobile/src/features/print/paper.ts).
 */

export interface Paper {
  /** Mã khổ đã chuẩn hóa (lưu vào mẫu in). */
  code: string;
  /** Giấy cuộn: không có chiều cao, phiếu dài bao nhiêu in bấy nhiêu. */
  roll: boolean;
  /** Bề ngang giấy (mm). */
  width: number;
  /** Chiều cao giấy (mm); giấy cuộn = null. */
  height: number | null;
  /** Lề trên/dưới và trái/phải (mm). */
  marginY: number;
  marginX: number;
}

const SHEETS: Record<string, { w: number; h: number; margin: number }> = {
  A4: { w: 210, h: 297, margin: 8 },
  A5: { w: 148, h: 210, margin: 8 },
  A6: { w: 105, h: 148, margin: 5 },
};

/** Giới hạn khổ tự nhập (mm). */
export const ROLL_WIDTH_RANGE = [30, 120] as const;
export const SHEET_SIZE_RANGE = [20, 1000] as const;

/** Khổ có sẵn trong ô chọn (thứ tự hiển thị). */
export const PAPER_PRESETS = ["A4", "A5", "A6", "K80", "K58"] as const;

const inRange = (n: number, [min, max]: readonly [number, number]) =>
  Number.isFinite(n) && n >= min && n <= max;

/**
 * Bề ngang đầu in nhiệt in tới được: cuộn 58 mm in 48 mm, cuộn 80 mm in 72 mm
 * (khổ khác ước lượng theo 2 khổ này).
 */
export function rollPrintableWidth(width: number): number {
  return width >= 80 ? width - 8 : width - 10;
}

function sheet(code: string, w: number, h: number, margin: number): Paper {
  return { code, roll: false, width: w, height: h, marginX: margin, marginY: margin };
}

function roll(width: number): Paper {
  return {
    code: `K${width}`,
    roll: true,
    width,
    height: null,
    // Phần đầu in không tới + 1,5 mm cho chữ không sát mép
    marginX: (width - rollPrintableWidth(width)) / 2 + 1.5,
    marginY: 2,
  };
}

/** Đọc khổ giấy của mẫu; trống hoặc không hợp lệ → `fallback` (mặc định A5). */
export function parsePaper(raw?: string | null, fallback = "A5"): Paper {
  const v = String(raw ?? "").trim().toUpperCase();
  const preset = SHEETS[v];
  if (preset) return sheet(v, preset.w, preset.h, preset.margin);
  const k = /^K(\d{2,3})$/.exec(v);
  if (k && inRange(Number(k[1]), ROLL_WIDTH_RANGE)) return roll(Number(k[1]));
  const c = /^(\d{2,4})X(\d{2,4})$/.exec(v);
  if (c) {
    const [w, h] = [Number(c[1]), Number(c[2])];
    if (inRange(w, SHEET_SIZE_RANGE) && inRange(h, SHEET_SIZE_RANGE)) {
      // Nhãn nhỏ lề hẹp, khổ to lề 8 mm như A4/A5
      const margin = Math.min(8, Math.max(2, Math.round(Math.min(w, h) / 15)));
      return sheet(`${w}x${h}`, w, h, margin);
    }
  }
  return fallback === "A5" ? sheet("A5", 148, 210, 8) : parsePaper(fallback);
}

/** Tên khổ cho người dùng: "A5 · 148 × 210 mm", "Giấy cuộn 80 mm", "100 × 150 mm". */
export function paperLabel(raw?: string | null): string {
  const p = parsePaper(raw);
  if (p.roll) return `Giấy cuộn ${p.width} mm`;
  const size = `${p.width} × ${p.height} mm`;
  return SHEETS[p.code] ? `${p.code} · ${size}` : size;
}

/** Khổ tự nhập: bỏ trống chiều cao = giấy cuộn. null = số không hợp lệ. */
export function customPaperCode(width: number, height: number | null): string | null {
  const w = Math.round(width);
  if (!height) return inRange(w, ROLL_WIDTH_RANGE) ? `K${w}` : null;
  const h = Math.round(height);
  return inRange(w, SHEET_SIZE_RANGE) && inRange(h, SHEET_SIZE_RANGE) ? `${w}x${h}` : null;
}

/** Bề ngang × cao của trang (mm) theo hướng giấy; giấy cuộn không xoay. */
export function pageSizeMm(paper: Paper, landscape = false): { width: number; height: number | null } {
  if (paper.roll || !landscape) return { width: paper.width, height: paper.height };
  return { width: paper.height!, height: paper.width };
}

/** Bề ngang vùng nội dung (mm) = trang trừ lề hai bên. */
export function contentWidthMm(paper: Paper, landscape = false): number {
  return pageSizeMm(paper, landscape).width - 2 * paper.marginX;
}

export const MM_TO_PX = 96 / 25.4;

/**
 * Luật `@page` cho bản in. Giấy cuộn cần chiều cao nội dung (`rollHeightMm`,
 * đo sau khi dựng); chưa có thì để trang dài 1 m, máy in nhiệt cắt theo phiếu.
 */
export function pageRule(paper: Paper, landscape = false, rollHeightMm?: number): string {
  const margin = `${paper.marginY}mm ${paper.marginX}mm`;
  if (paper.roll) {
    const h = Math.ceil(rollHeightMm ?? 1000);
    return `@page { size: ${paper.width}mm ${h}mm; margin: ${margin}; }`;
  }
  const size = SHEETS[paper.code]
    ? `${paper.code} ${landscape ? "landscape" : "portrait"}`
    : (() => {
        const { width, height } = pageSizeMm(paper, landscape);
        return `${width}mm ${height}mm`;
      })();
  return `@page { size: ${size}; margin: ${margin}; }`;
}
