/**
 * Tính VAT phía client — KHỚP TUYỆT ĐỐI với backend misa-vat.util.ts (computeLineVat)
 * để số liệu hiển thị trên trang Hóa đơn VAT giống hệt chứng từ đẩy lên Misa.
 *
 * Công thức cho 1 dòng hàng (giá nhập là giá ĐÃ GỒM thuế):
 *   - unitPriceAfterTax = price - discount            (đơn giá sau thuế)
 *   - unitPrice         = round((price - discount) / (1 + rate/100), 2)  (đơn giá trước thuế)
 *   - amountBeforeTax   = round(unitPrice * quantity)  (thành tiền trước thuế)
 *   - vatAmount         = trunc(amountBeforeTax * rate / 100)
 *   - amountAfterTax    = amountBeforeTax + vatAmount  (thành tiền sau thuế)
 */

import { LINE_VAT_PRODUCT_CODES } from "@/lib/utils/line-vat";

export const MISA_VAT_RATE = 8;

/**
 * Loại thuế của 1 dòng — KHỚP backend misa-vat.util.ts (resolveLineVatRate).
 *  - VAT  : chịu thuế GTGT theo `rate` (%).
 *  - KKKNT: không kê khai nộp thuế — KHÔNG phải thuế suất 0%; không bóc thuế,
 *           tiền thuế = 0 (Misa vat_rate = -2).
 */
export type LineVatKind = "VAT" | "KKKNT";

export interface ResolvedLineVat {
  kind: LineVatKind;
  /** % thuế khi kind = VAT (với KKKNT là null — không có thuế suất). */
  rate: number | null;
  /** "8%", "5%" hoặc "KKKNT" (không bao giờ "0%" cho KKKNT). */
  label: string;
}

/**
 * SP trong LINE_VAT_PRODUCT_CODES đã chọn GTGT trên POS: 5 → VAT 5%,
 * 0 → KKKNT. Còn lại (SP khác, dòng chứng từ cũ chưa chọn) → fallbackRate.
 */
export function resolveLineVatRate(
  line: {
    productCode?: string | null;
    product?: { code?: string | null } | null;
    lineVatRate?: number | string | null;
  },
  fallbackRate: number = MISA_VAT_RATE
): ResolvedLineVat {
  const code = String(line.product?.code ?? line.productCode ?? "").trim();
  if (LINE_VAT_PRODUCT_CODES.includes(code) && line.lineVatRate != null) {
    const chosen = Number(line.lineVatRate);
    if (chosen === 0) return { kind: "KKKNT", rate: null, label: "KKKNT" };
    if (Number.isFinite(chosen) && chosen > 0) {
      return { kind: "VAT", rate: chosen, label: `${chosen}%` };
    }
  }
  return { kind: "VAT", rate: fallbackRate, label: `${fallbackRate}%` };
}

export interface VatLineInput {
  quantity: number | string;
  price: number | string;
  discount?: number | string | null;
  /**
   * % VAT riêng của dòng (vd lấy từ product.vat). Nếu không set thì dùng
   * tham số vatRate của computeInvoiceVat (mặc định MISA_VAT_RATE = 8).
   */
  vatRate?: number | null;
  /** Loại thuế đã resolve — ưu tiên hơn vatRate (dùng cho KKKNT / GTGT dòng). */
  resolvedVat?: ResolvedLineVat | null;
}

export interface VatLineResult {
  quantity: number;
  /** Đơn giá trước thuế (đã bóc VAT) */
  unitPriceBeforeTax: number;
  /** Đơn giá sau thuế (price - discount) */
  unitPriceAfterTax: number;
  /** % VAT */
  vatRate: number;
  /** Giảm giá (đơn vị tiền, trên 1 đơn vị) */
  discount: number;
  /** Thành tiền trước thuế */
  amountBeforeTax: number;
  /** Tiền thuế VAT của dòng */
  vatAmount: number;
  /** Thành tiền sau thuế */
  amountAfterTax: number;
}

export function computeLineVat(
  line: VatLineInput,
  vatRate: number = MISA_VAT_RATE
): VatLineResult {
  const quantity = Number(line.quantity);
  const originalPrice = Number(line.price);
  const discountAmount = Number(line.discount || 0);

  const unitPriceAfterTax = originalPrice - discountAmount;
  const unitPriceBeforeTax =
    Math.round((unitPriceAfterTax / (1 + vatRate / 100)) * 100) / 100;
  // Neo THÀNH TIỀN SAU THUẾ vào giá đã gồm thuế (đơn giá sau thuế × số lượng),
  // rồi bóc ngược tiền trước thuế và VAT từ đó. Nhờ vậy trên TỪNG dòng luôn có
  // amountBeforeTax + vatAmount === amountAfterTax, và tổng sau thuế của cả hóa
  // đơn === tổng tiền hàng (không bị lệch do làm tròn/cắt từng dòng).
  const amountAfterTax = Math.round(unitPriceAfterTax * quantity);
  const amountBeforeTax = Math.round(amountAfterTax / (1 + vatRate / 100));
  const vatAmount = amountAfterTax - amountBeforeTax;

  return {
    quantity,
    unitPriceBeforeTax,
    unitPriceAfterTax,
    vatRate,
    discount: discountAmount,
    amountBeforeTax,
    vatAmount,
    amountAfterTax,
  };
}

/**
 * Tính tiền 1 dòng theo loại thuế: KKKNT không bóc thuế (trước thuế = sau thuế,
 * thuế = 0); VAT dùng computeLineVat như cũ.
 */
export function computeLineVatForKind(
  line: VatLineInput,
  resolved: ResolvedLineVat
): VatLineResult {
  if (resolved.kind === "KKKNT") {
    const quantity = Number(line.quantity);
    const discountAmount = Number(line.discount || 0);
    const unitPriceAfterTax = Number(line.price) - discountAmount;
    const amountAfterTax = Math.round(unitPriceAfterTax * quantity);
    return {
      quantity,
      unitPriceBeforeTax: unitPriceAfterTax,
      unitPriceAfterTax,
      vatRate: 0,
      discount: discountAmount,
      amountBeforeTax: amountAfterTax,
      vatAmount: 0,
      amountAfterTax,
    };
  }
  return computeLineVat(line, resolved.rate ?? MISA_VAT_RATE);
}

export interface InvoiceVatResult {
  lines: VatLineResult[];
  totalPreTax: number;
  totalVat: number;
  totalAfterTax: number;
}

/** Tính VAT cho cả hóa đơn (cộng dồn từng dòng). */
export function computeInvoiceVat(
  lines: VatLineInput[],
  vatRate: number = MISA_VAT_RATE
): InvoiceVatResult {
  const lineResults = lines.map((l) =>
    l.resolvedVat
      ? computeLineVatForKind(l, l.resolvedVat)
      : computeLineVat(l, l.vatRate ?? vatRate)
  );
  let totalPreTax = 0;
  let totalVat = 0;
  let totalAfterTax = 0;
  for (const r of lineResults) {
    totalPreTax += r.amountBeforeTax;
    totalVat += r.vatAmount;
    totalAfterTax += r.amountAfterTax;
  }

  return { lines: lineResults, totalPreTax, totalVat, totalAfterTax };
}

// ─── Quy tắc riêng khi đẩy hóa đơn lên Misa ────────────────────────────────
// KHỚP backend misa-vat.util.ts (planMisaInvoiceLines) — sửa 1 bên phải sửa cả 2.

/** Thùng xốp: không đẩy dòng riêng lên Misa, tiền phân bổ vào giá SP khác. */
export const MISA_PACKAGING_PRODUCT_CODES = ["TX"];

/** Đổi đơn vị khi đẩy Misa: SL × factor, đơn giá ÷ factor (BSA1: 1 bao = 25 kg). */
export const MISA_UNIT_CONVERSIONS: Record<
  string,
  { factor: number; unitName: string }
> = {
  BSA1: { factor: 25, unitName: "Kg" },
};

export const isMisaPackagingProduct = (code?: string | null) =>
  MISA_PACKAGING_PRODUCT_CODES.includes(String(code ?? "").trim());

export interface MisaPlanLine extends VatLineResult {
  /** true = thùng xốp đã phân bổ vào giá, không đẩy Misa (tiền = 0). */
  excluded: boolean;
  posQuantity: number;
  /** SL gửi Misa (đã × factor). */
  misaQuantity: number;
  /** Đơn vị bắt buộc trên Misa (vd "Kg"), null = theo danh mục. */
  unitName: string | null;
  /** round((price - discount) × quantity) trên POS. */
  baseAmount: number;
  /** Phân bổ ship + thùng xốp − giảm giá tổng HĐ. */
  allocation: number;
}

export interface MisaInvoicePlan {
  lines: MisaPlanLine[];
  pool: number;
  unallocated: number;
  totalPreTax: number;
  totalVat: number;
  totalAfterTax: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Dòng hóa đơn đúng như chứng từ đẩy Misa:
 *  - TX (thùng xốp) bỏ dòng; pool = ship + tiền TX − giảm giá tổng HĐ chia theo
 *    số lượng POS cho các dòng > 0đ (làm tròn lũy kế theo id dòng → tổng sau
 *    thuế = Tổng cộng POS, không lệch 1đ).
 *  - Giảm giá lớn: dòng bị trừ quá tiền của nó về 0đ (không âm), phần dư chia
 *    cho các dòng còn lại; giảm 100% → mọi dòng 0đ.
 *  - BSA1: SL × 25, đơn giá ÷ 25 (thành tiền không đổi).
 *  - Không có dòng nào để phân bổ → giữ như cũ (TX vẫn là dòng riêng).
 */
export function planMisaInvoiceLines(invoice: {
  shippingFee?: number | string | null;
  discount?: number | string | null;
  details?:
    | {
        id?: number | null;
        productCode?: string | null;
        product?: { code?: string | null; vat?: number | string | null } | null;
        quantity: number | string;
        price: number | string;
        discount?: number | string | null;
        lineVatRate?: number | string | null;
      }[]
    | null;
}): MisaInvoicePlan {
  const details = invoice.details || [];
  const base = details.map((d) => {
    const quantity = Number(d.quantity);
    const unitAfterTax = Number(d.price) - Number(d.discount || 0);
    const code = String(d.product?.code ?? d.productCode ?? "").trim();
    return {
      code,
      quantity,
      baseAmount: Math.round(unitAfterTax * quantity),
      isPackaging: isMisaPackagingProduct(code),
    };
  });

  const eligible = base
    .map((b, index) => ({ ...b, index, id: details[index].id }))
    .filter((b) => !b.isPackaging && b.baseAmount > 0 && b.quantity > 0);
  const eligibleQty = eligible.reduce((sum, b) => sum + b.quantity, 0);
  const canAllocate = eligible.length > 0 && eligibleQty > 0;

  const packagingAmount = base
    .filter((b) => b.isPackaging)
    .reduce((sum, b) => sum + b.baseAmount, 0);
  const pool =
    Math.round(Number(invoice.shippingFee || 0)) -
    Math.round(Number(invoice.discount || 0)) +
    packagingAmount;

  const allocation = new Map<number, number>();
  let unallocated = canAllocate ? 0 : pool;
  if (canAllocate && pool !== 0) {
    const byId = (
      a: (typeof eligible)[number],
      b: (typeof eligible)[number]
    ) =>
      (a.id ?? Number.MAX_SAFE_INTEGER) - (b.id ?? Number.MAX_SAFE_INTEGER) ||
      a.index - b.index;

    let active = eligible;
    let activePool = pool;

    if (pool < 0) {
      // Giảm giá: dòng bị trừ quá tiền của nó → 0đ, phần dư chia cho dòng còn
      // lại. Xét đơn giá thấp → cao, điều kiện nhân chéo (khớp backend + SQL).
      const discountLeft = -pool;
      const byUnitPrice = [...eligible].sort(
        (a, b) =>
          a.baseAmount * b.quantity - b.baseAmount * a.quantity || byId(a, b)
      );
      const zeroed = new Set<number>();
      let amountBefore = 0;
      let qtyBefore = 0;
      for (const line of byUnitPrice) {
        if (
          line.baseAmount * (eligibleQty - qtyBefore) <=
          (discountLeft - amountBefore) * line.quantity
        ) {
          zeroed.add(line.index);
          allocation.set(line.index, -line.baseAmount);
          activePool += line.baseAmount;
        }
        amountBefore += line.baseAmount;
        qtyBefore += line.quantity;
      }
      active = eligible.filter((line) => !zeroed.has(line.index));
      if (active.length === 0) {
        unallocated = activePool;
        activePool = 0;
      }
    }

    const activeQty = active.reduce((sum, line) => sum + line.quantity, 0);
    let cumulativeQty = 0;
    let allocatedSoFar = 0;
    for (const line of [...active].sort(byId)) {
      cumulativeQty += line.quantity;
      const target = Math.round((activePool * cumulativeQty) / activeQty);
      allocation.set(line.index, target - allocatedSoFar);
      allocatedSoFar = target;
    }
  }

  const lines: MisaPlanLine[] = details.map((d, index) => {
    const { code, quantity, baseAmount, isPackaging } = base[index];
    const conversion = MISA_UNIT_CONVERSIONS[code];
    const factor = conversion?.factor ?? 1;
    const misaQuantity = quantity * factor;
    const resolved = resolveLineVatRate(d, Number(d.product?.vat ?? 8));
    const lineVat = computeLineVatForKind(
      { quantity: d.quantity, price: d.price, discount: d.discount },
      resolved
    );
    const common = {
      posQuantity: quantity,
      misaQuantity,
      unitName: conversion?.unitName ?? null,
      baseAmount,
      vatRate: lineVat.vatRate,
      discount: lineVat.discount,
    };

    if (isPackaging && canAllocate) {
      return {
        ...common,
        excluded: true,
        quantity: misaQuantity,
        allocation: 0,
        unitPriceBeforeTax: 0,
        unitPriceAfterTax: 0,
        amountBeforeTax: 0,
        vatAmount: 0,
        amountAfterTax: 0,
      };
    }

    const extra = allocation.get(index) ?? 0;
    if (extra === 0 && factor === 1) {
      return { ...lineVat, ...common, excluded: false, allocation: 0 };
    }

    const amountAfterTax = baseAmount + extra;
    const amountBeforeTax =
      resolved.kind === "KKKNT"
        ? amountAfterTax
        : Math.round(
            amountAfterTax / (1 + (resolved.rate ?? MISA_VAT_RATE) / 100)
          );
    return {
      ...common,
      excluded: false,
      quantity: misaQuantity,
      allocation: extra,
      unitPriceAfterTax: misaQuantity
        ? round2(amountAfterTax / misaQuantity)
        : 0,
      unitPriceBeforeTax: misaQuantity
        ? round2(amountBeforeTax / misaQuantity)
        : 0,
      amountBeforeTax,
      vatAmount: amountAfterTax - amountBeforeTax,
      amountAfterTax,
    };
  });

  let totalPreTax = 0;
  let totalVat = 0;
  let totalAfterTax = 0;
  for (const l of lines) {
    totalPreTax += l.amountBeforeTax;
    totalVat += l.vatAmount;
    totalAfterTax += l.amountAfterTax;
  }

  return {
    lines,
    pool,
    unallocated,
    totalPreTax,
    totalVat,
    totalAfterTax,
  };
}
