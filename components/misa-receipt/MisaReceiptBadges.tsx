import {
  CheckCircle2,
  Circle,
  Clock,
  MinusCircle,
  XCircle,
} from "lucide-react";
import type {
  ReceiptSourceType,
  ReceiptSyncStatus,
} from "@/lib/api/misa-receipt";

export const RECEIPT_STATUS_META: Record<
  ReceiptSyncStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  NOT_PUSHED: {
    label: "Chưa đẩy",
    className: "bg-gray-100 text-gray-600",
    Icon: Circle,
  },
  PENDING: {
    label: "Chờ xử lý",
    className: "bg-yellow-100 text-yellow-700",
    Icon: Clock,
  },
  SYNCED: {
    label: "Đã đồng bộ",
    className: "bg-green-100 text-green-700",
    Icon: CheckCircle2,
  },
  FAILED: {
    label: "Thất bại",
    className: "bg-red-100 text-red-700",
    Icon: XCircle,
  },
  SKIP: {
    label: "Đã nhập tay",
    className: "bg-gray-100 text-gray-600",
    Icon: MinusCircle,
  },
};

export function ReceiptStatusBadge({ status }: { status: ReceiptSyncStatus }) {
  const meta = RECEIPT_STATUS_META[status] ?? RECEIPT_STATUS_META.NOT_PUSHED;
  const { Icon } = meta;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${meta.className}`}>
      <Icon className="w-3 h-3" />
      {meta.label}
    </span>
  );
}

export function ReceiptSourceChip({ source }: { source: ReceiptSourceType }) {
  return source === "SEPAY" ? (
    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 whitespace-nowrap">
      SePay
    </span>
  ) : (
    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 whitespace-nowrap">
      Nhập tay
    </span>
  );
}

/** Chip nhỏ cho lý do chặn / cảnh báo. */
export function IssueChip({
  tone,
  children,
}: {
  tone: "red" | "orange" | "yellow";
  children: React.ReactNode;
}) {
  const cls =
    tone === "red"
      ? "bg-red-100 text-red-700"
      : tone === "orange"
        ? "bg-orange-100 text-orange-800"
        : "bg-amber-100 text-amber-800";
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {children}
    </span>
  );
}

/** "YYYY-MM-DD HH:mm:ss" (giờ VN) → "dd/mm HH:mm" — tách chuỗi, không new Date. */
export function formatReceiptDate(date: string, withYear = false): string {
  const [d, t = ""] = (date || "").split(" ");
  const [y, m, day] = d.split("-");
  if (!y || !m || !day) return date || "-";
  return `${day}/${m}${withYear ? `/${y}` : ""}${t ? ` ${t.slice(0, withYear ? 8 : 5)}` : ""}`;
}

export const MATCHED_BY_LABEL: Record<string, string> = {
  saved: "đã lưu",
  tax_code: "khớp MST",
  invoice_name: "khớp tên HĐ",
};
