/** Công ty Misa của sản phẩm: 1 = Misa 1 (mặc định), 2 = Misa 2. */
export type MisaCompanyId = 1 | 2;

export const toMisaCompanyId = (value: unknown): MisaCompanyId =>
  Number(value) === 2 ? 2 : 1;

/** Liên kết Misa của sản phẩm trên form: Misa nào + mã, tên, đơn vị bên Misa đó. */
export interface MisaMapping {
  company: MisaCompanyId;
  code: string;
  name: string;
  unit: string;
}

interface MisaMappedProduct {
  misa_company?: number;
  misa_code?: string;
  misa_name?: string;
  misa_unit?: string;
}

export const toMisaMapping = (
  product?: MisaMappedProduct | null
): MisaMapping => ({
  company: toMisaCompanyId(product?.misa_company),
  code: product?.misa_code || "",
  name: product?.misa_name || "",
  unit: product?.misa_unit || "",
});

export const misaMappingPayload = (mapping: MisaMapping) => ({
  misa_company: mapping.company,
  misa_code: mapping.code,
  misa_name: mapping.name,
  misa_unit: mapping.unit,
});

export interface MisaProductCompanies {
  misa2ProductIds: number[];
  /** Thùng xốp: không thuộc Misa nào. */
  neutralProductIds: number[];
}

export interface MisaCheckLine {
  id: number;
  code: string;
}

/**
 * Chia sản phẩm theo Misa. Trả null khi chứng từ chỉ có hàng của 1 Misa (không cần cảnh báo).
 * Cùng quy tắc với resolveMisaCompany ở backend.
 */
export function findMixedMisa(
  lines: MisaCheckLine[],
  companies?: MisaProductCompanies
): Record<MisaCompanyId, string[]> | null {
  if (!companies?.misa2ProductIds.length) return null;
  const misa2 = new Set(companies.misa2ProductIds);
  const neutral = new Set(companies.neutralProductIds);
  const codes: Record<MisaCompanyId, Set<string>> = {
    1: new Set(),
    2: new Set(),
  };
  for (const { id, code } of lines) {
    if (neutral.has(id)) continue;
    codes[misa2.has(id) ? 2 : 1].add(code);
  }
  if (!codes[1].size || !codes[2].size) return null;
  return { 1: [...codes[1]], 2: [...codes[2]] };
}
