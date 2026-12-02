import type { KpiRule, KpiRuleOptions } from "@/lib/api/analytics-kpi-sale";
import { fmtDate } from "./kpiFormat";

export interface RulePart {
  key: string;
  label: string;
  /** Nội dung ngắn trên chip. */
  text: string;
  /** Câu đầy đủ ("người bán là A hoặc B"). */
  sentence: string;
}

/** Các ô đã điền của một điều kiện, ghi bằng tên. Các phần phải cùng đúng (VÀ). */
export function ruleParts(
  rule: Omit<KpiRule, "id" | "unitId" | "isActive" | "note">,
  options?: KpiRuleOptions,
): RulePart[] {
  const person = (id: number) =>
    options?.people.find((p) => p.id === id)?.name ?? `#${id}`;
  const group = (id: number) =>
    options?.groups.find((g) => g.id === id)?.name ?? `#${id}`;
  const out: RulePart[] = [];
  const add = (key: string, label: string, list: string[], verb: string) => {
    if (list.length)
      out.push({
        key,
        label,
        text: list.join(" / "),
        sentence: `${verb} ${list.join(" hoặc ")}`,
      });
  };
  add("seller", "Người bán", rule.sellerIds.map(person), "người bán là");
  add("pic", "Sale PIC", rule.salePicIds.map(person), "Sale PIC của khách là");
  add(
    "group",
    "Nhóm khách",
    [
      ...rule.customerGroupIds.map(group),
      ...rule.groupNameContains.map((s) => `nhóm có chữ “${s}”`),
    ],
    "khách thuộc nhóm",
  );
  add(
    "name",
    "Tên khách chứa",
    rule.nameContains.map((s) => `“${s}”`),
    "tên khách có chữ",
  );
  if (rule.validFrom || rule.validTo) {
    const from = rule.validFrom ? fmtDate(rule.validFrom) : "…";
    const to = rule.validTo ? fmtDate(rule.validTo) : "…";
    out.push({
      key: "date",
      label: "Hiệu lực",
      text: `${from} – ${to}`,
      sentence: `ngày hoá đơn trong ${from} – ${to}`,
    });
  }
  return out;
}
