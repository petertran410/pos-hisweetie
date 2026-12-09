import { formatMonthYear } from "@/components/ui/DatePickerInput";
import { formatNumber } from "@/lib/utils";

type SplitValues = {
  damaged?: number | string | null;
  promo?: number | string | null;
  nearExpiry?: number | string | null;
};

const fmt = (value: number) => formatNumber(value, "en-US", { max: 2 });

/**
 * Phần bục rách / hàng KM / cận date trong SL của 1 dòng chứng từ (phần còn
 * lại là hàng thường). Có `received` mà số nhận khác số chuyển → thêm
 * "nhận N". Dòng toàn hàng thường → không hiện gì.
 */
export function ConditionSplitBadges({
  split,
  received,
  soldExpiryDate,
}: {
  split: SplitValues;
  received?: SplitValues;
  soldExpiryDate?: string | null;
}) {
  const lot = soldExpiryDate
    ? `NSX ${formatMonthYear(soldExpiryDate)}`
    : "Chưa xác định NSX";
  const items = [
    {
      key: "damaged" as const,
      label: "Bục rách",
      className: "bg-red-50 text-red-600 border-red-200",
    },
    {
      key: "promo" as const,
      label: "Hàng KM",
      className: "bg-green-50 text-green-700 border-green-200",
    },
    {
      key: "nearExpiry" as const,
      label: "Cận date",
      className: "bg-amber-50 text-amber-700 border-amber-200",
    },
  ]
    .map((item) => ({
      ...item,
      sent: Number(split[item.key] || 0),
      got: received ? Number(received[item.key] || 0) : undefined,
    }))
    .filter((item) => item.sent > 0 || (item.got ?? 0) > 0);

  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 mt-1">
      {items.map((item) => (
        <span
          key={item.key}
          className={`inline-block px-1.5 py-0.5 text-xs rounded-full border whitespace-nowrap ${item.className}`}>
          {item.label} {fmt(item.sent)}
          {item.got !== undefined && item.got !== item.sent
            ? ` · nhận ${fmt(item.got)}`
            : ""}
          {item.key === "nearExpiry" ? ` · ${lot}` : ""}
        </span>
      ))}
    </div>
  );
}
