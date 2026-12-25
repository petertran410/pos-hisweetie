"use client";

import { Ban, FileText, Loader2, Paperclip } from "lucide-react";
import type {
  FuelMetrics,
  VehicleEntry,
  VehicleEntryKind,
} from "@/lib/api/internal-finance";
import { formatDateOnly, formatVnDateTime } from "@/lib/internal-finance/dates";
import {
  ENTRY_STATUS_LABELS,
  FUEL_ADVANCE_USED_LABEL,
  FUEL_NORM_TOLERANCE,
  isFuelAdvanceUsed,
} from "@/lib/internal-finance/vehicle-constants";
import { formatCurrency } from "@/lib/utils";

type Column = {
  key: string;
  label: string;
  width: string;
  align?: "right";
  render: (row: VehicleEntry) => React.ReactNode;
};

const dash = <span className="text-gray-400">-</span>;

const numberCell = (value: number | string | null | undefined, digits = 0) => {
  if (value === null || value === undefined || value === "") return dash;
  const number = Number(value);
  if (!Number.isFinite(number)) return dash;
  return number.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
};

const CHECK_CLASS: Record<string, string> = {
  NORMAL: "bg-green-100 text-green-700",
  ABNORMAL: "bg-red-100 text-red-700",
  UNSET: "bg-gray-100 text-gray-500",
};
const CHECK_TEXT: Record<string, string> = {
  NORMAL: "Bình thường",
  ABNORMAL: "Bất thường",
  UNSET: "Chưa đặt",
};

const ODO_CHECK_TITLE: Record<string, string> = {
  BACKWARD:
    "ODO lệch thứ tự ngày: cao hơn các lần đổ sau hoặc thấp hơn các lần đổ trước. Đối chiếu ảnh đồng hồ.",
  JUMP: "Km từ lần đổ trước quá xa: ODO nhập sai hoặc thiếu phiếu xăng ở giữa.",
};

const formatRate = (value: number, digits: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

export function CheckBadges({ metrics }: { metrics?: FuelMetrics | null }) {
  // Định mức: L/100km của phiếu lệch quá ±FUEL_NORM_TOLERANCE so với định mức xe.
  const consumption = metrics?.consumptionCheck
    ? metrics.consumptionCheck
    : metrics?.litersPer100Km != null && metrics.norm === null
      ? "UNSET"
      : null;
  const liters =
    metrics?.litersPer100Km != null
      ? `Phiếu này: ${formatRate(metrics.litersPer100Km, 2)} L/100km`
      : "";
  const badges: Array<[string, string | null, string]> = [
    [
      "ODO",
      metrics?.odoCheck ? "ABNORMAL" : null,
      metrics?.odoCheck ? ODO_CHECK_TITLE[metrics.odoCheck] : "",
    ],
    [
      "Định mức",
      consumption,
      metrics?.norm != null
        ? `${liters} · Định mức: ${formatRate(metrics.norm, 2)} ± ${FUEL_NORM_TOLERANCE} L/100km (${formatRate(metrics.norm - FUEL_NORM_TOLERANCE, 2)} – ${formatRate(metrics.norm + FUEL_NORM_TOLERANCE, 2)})`
        : `${liters} · Xe chưa đặt định mức: vào Danh sách xe → Sửa để đặt`,
    ],
    [
      "đ/km",
      metrics?.costCheck ?? null,
      metrics?.costPerKm != null
        ? `Phiếu này: ${formatRate(metrics.costPerKm, 0)} đ/km, so với ngưỡng đ/km đặt trên xe`
        : "",
    ],
  ];
  if (!badges.some(([, check]) => check)) {
    return (
      <span className="text-xs text-gray-400">
        {metrics && metrics.prevOdo == null
          ? "Chưa có lần đổ trước"
          : "Chưa đủ dữ liệu"}
      </span>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      {badges.map(([label, check, title]) =>
        check ? (
          <span
            key={label}
            title={title}
            className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${CHECK_CLASS[check]}`}>
            {label}: {CHECK_TEXT[check]}
          </span>
        ) : null,
      )}
    </div>
  );
}

export const STATUS_CLASS: Record<string, string> = {
  APPROVED: "bg-green-100 text-green-700",
  POSTED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-500",
  IN_WEEKLY_APPROVAL: "bg-amber-100 text-amber-700",
  READY_FOR_WEEKLY_APPROVAL: "bg-blue-100 text-blue-700",
};

/** Danh sách cột của từng tab, dùng cho nút "Cột hiển thị". */
export const VEHICLE_ENTRY_COLUMNS: Record<
  VehicleEntryKind,
  Array<{ key: string; label: string }>
> = {
  FUEL: [
    { key: "time", label: "Thời gian" },
    { key: "vehicle", label: "Xe" },
    { key: "driver", label: "Lái xe" },
    { key: "location", label: "Địa điểm" },
    { key: "unitPrice", label: "Đơn giá" },
    { key: "liters", label: "Số lít" },
    { key: "amount", label: "Số tiền" },
    { key: "odo", label: "ODO" },
    { key: "prevOdo", label: "ODO kỳ trước" },
    { key: "nextOdo", label: "ODO kỳ sau" },
    { key: "km", label: "Km trong kỳ" },
    { key: "costPerKm", label: "đ/km" },
    { key: "norm", label: "l/100km" },
    { key: "check", label: "Kiểm tra" },
    { key: "payer", label: "Người chi" },
    { key: "note", label: "Ghi chú" },
    { key: "files", label: "Ảnh" },
    { key: "status", label: "Trạng thái" },
  ],
  VEHICLE_CARE: [
    { key: "time", label: "Thời gian" },
    { key: "vehicle", label: "Xe" },
    { key: "services", label: "Loại dịch vụ" },
    { key: "dueAt", label: "Hạn ĐK / BH" },
    { key: "odo", label: "ODO" },
    { key: "amount", label: "Chi phí" },
    { key: "driver", label: "Lái xe" },
    { key: "payer", label: "Người chi" },
    { key: "note", label: "Ghi chú" },
    { key: "files", label: "Ảnh" },
    { key: "status", label: "Trạng thái" },
  ],
};

export function VehicleEntryTable({
  kind,
  rows,
  isLoading,
  editBlockReason,
  cancelBlockReason,
  cancellingId,
  onOpenAttachments,
  onEdit,
  onCancel,
  shows,
  highlightId,
}: {
  kind: VehicleEntryKind;
  rows: VehicleEntry[];
  isLoading: boolean;
  /** Lý do khóa nút Sửa / Hủy (null: bấm được). Nút luôn hiện. */
  editBlockReason: (row: VehicleEntry) => string | null;
  cancelBlockReason: (row: VehicleEntry) => string | null;
  cancellingId: number | null;
  onOpenAttachments: (row: VehicleEntry) => void;
  onEdit: (row: VehicleEntry) => void;
  onCancel: (row: VehicleEntry) => void;
  /** Cột nào đang hiện (theo nút "Cột hiển thị" ở trang). */
  shows: (key: string) => boolean;
  /** Dòng mở từ link (?Code=) được tô sáng. */
  highlightId?: number | null;
}) {
  const vehicleName = (row: VehicleEntry) =>
    row.vehicle?.label || row.vehicleName || "-";
  const shared = {
    time: {
      key: "time",
      label: "Thời gian",
      width: "140px",
      render: (row: VehicleEntry) => (
        <div>
          <div className="whitespace-nowrap text-gray-900">
            {formatVnDateTime(row.occurredAt)}
          </div>
          <div className="font-mono text-[11px] text-gray-400">{row.code}</div>
        </div>
      ),
    },
    vehicle: {
      key: "vehicle",
      label: "Xe",
      width: "170px",
      render: (row: VehicleEntry) => (
        <div>
          <div className="font-medium text-gray-900">{vehicleName(row)}</div>
          <div className="text-xs text-gray-500">{row.branch?.name}</div>
        </div>
      ),
    },
    driver: {
      key: "driver",
      label: "Lái xe",
      width: "150px",
      render: (row: VehicleEntry) => row.creator?.name || dash,
    },
    payer: {
      key: "payer",
      label: "Người chi",
      width: "150px",
      render: (row: VehicleEntry) => row.payer?.name || dash,
    },
    odo: {
      key: "odo",
      label: "ODO",
      width: "90px",
      align: "right" as const,
      render: (row: VehicleEntry) => numberCell(row.vehicleOdo),
    },
    files: {
      key: "files",
      label: "Ảnh",
      width: "70px",
      render: (row: VehicleEntry) =>
        row.attachments?.length ? (
          <button
            type="button"
            title={`Xem ${row.attachments.length} ảnh`}
            onClick={() => onOpenAttachments(row)}
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs text-brand hover:border-brand hover:bg-brand-soft">
            <Paperclip className="h-3.5 w-3.5" />
            {row.attachments.length}
          </button>
        ) : (
          dash
        ),
    },
    status: {
      key: "status",
      label: "Trạng thái",
      width: "140px",
      render: (row: VehicleEntry) => (
        <div>
          {isFuelAdvanceUsed(row) ? (
            // Phiếu xăng Kho HN: trừ vào tiền ứng xăng, không vào Approval tuần.
            <span className="inline-flex whitespace-nowrap rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
              {FUEL_ADVANCE_USED_LABEL}
            </span>
          ) : (
            <span
              className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${
                STATUS_CLASS[row.status] || "bg-gray-100 text-gray-600"
              }`}>
              {ENTRY_STATUS_LABELS[row.status] || row.status}
            </span>
          )}
          {row.status === "CANCELLED" && row.cancelReason && (
            <div
              className="mt-0.5 max-w-[160px] break-words text-[11px] text-red-600"
              title={[
                row.canceller?.name,
                row.cancelledAt
                  ? new Date(row.cancelledAt).toLocaleString("vi-VN")
                  : "",
              ]
                .filter(Boolean)
                .join(" · ")}>
              {row.cancelReason}
            </div>
          )}
          {row.weeklyBatch?.code && (
            <div
              className="mt-0.5 max-w-[130px] truncate font-mono text-[11px] text-gray-400"
              title={row.weeklyBatch.code}>
              {row.weeklyBatch.code}
            </div>
          )}
        </div>
      ),
    },
    note: {
      key: "note",
      label: "Ghi chú",
      width: "200px",
      render: (row: VehicleEntry) =>
        row.note ? (
          <div className="max-w-[220px] break-words text-gray-700">
            {row.note}
          </div>
        ) : (
          dash
        ),
    },
  } satisfies Record<string, Column>;

  const allColumns: Column[] =
    kind === "FUEL"
      ? [
          shared.time,
          shared.vehicle,
          shared.driver,
          {
            key: "location",
            label: "Địa điểm",
            width: "180px",
            render: (row) =>
              row.vehicleLocation ? (
                <div
                  className="max-w-[200px] truncate text-gray-700"
                  title={row.vehicleLocation}>
                  {row.vehicleLocation}
                </div>
              ) : (
                dash
              ),
          },
          {
            key: "unitPrice",
            label: "Đơn giá",
            width: "90px",
            align: "right",
            render: (row) => numberCell(row.vehicleUnitPrice),
          },
          {
            key: "liters",
            label: "Số lít",
            width: "80px",
            align: "right",
            render: (row) => numberCell(row.vehicleLiters, 2),
          },
          {
            key: "amount",
            label: "Số tiền",
            width: "110px",
            align: "right",
            render: (row) => (
              <span className="font-semibold text-red-600">
                {formatCurrency(row.amount)}
              </span>
            ),
          },
          shared.odo,
          {
            key: "prevOdo",
            label: "ODO kỳ trước",
            width: "110px",
            align: "right",
            render: (row) => numberCell(row.metrics?.prevOdo),
          },
          {
            key: "nextOdo",
            label: "ODO kỳ sau",
            width: "110px",
            align: "right",
            render: (row) => numberCell(row.metrics?.nextOdo),
          },
          {
            key: "km",
            label: "Km trong kỳ",
            width: "100px",
            align: "right",
            render: (row) => numberCell(row.metrics?.kmInPeriod),
          },
          {
            key: "costPerKm",
            label: "đ/km",
            width: "80px",
            align: "right",
            render: (row) => numberCell(row.metrics?.costPerKm),
          },
          {
            key: "norm",
            label: "l/100km",
            width: "80px",
            align: "right",
            render: (row) => numberCell(row.metrics?.litersPer100Km, 2),
          },
          {
            key: "check",
            label: "Kiểm tra",
            width: "170px",
            render: (row) => <CheckBadges metrics={row.metrics} />,
          },
          shared.payer,
          shared.note,
          shared.files,
          shared.status,
        ]
      : [
          shared.time,
          shared.vehicle,
          {
            key: "services",
            label: "Loại dịch vụ",
            width: "200px",
            render: (row) => {
              const services = row.vehicleServiceTypes?.length
                ? row.vehicleServiceTypes
                : (row.vehicleServiceType || "")
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean);
              return services.length ? (
                <div className="flex flex-wrap gap-1">
                  {services.map((service) => (
                    <span
                      key={service}
                      className="rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">
                      {service}
                    </span>
                  ))}
                </div>
              ) : (
                dash
              );
            },
          },
          {
            key: "dueAt",
            label: "Hạn ĐK / BH",
            width: "110px",
            render: (row) =>
              row.vehicleDueAt ? formatDateOnly(row.vehicleDueAt) : dash,
          },
          shared.odo,
          {
            key: "amount",
            label: "Chi phí",
            width: "110px",
            align: "right",
            render: (row) => (
              <span className="font-semibold text-red-600">
                {formatCurrency(row.amount)}
              </span>
            ),
          },
          shared.driver,
          shared.payer,
          shared.note,
          shared.files,
          shared.status,
        ];

  const columns = allColumns.filter((column) => shows(column.key));

  return (
    <div className="min-w-0 flex-1 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-gray-50">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={`whitespace-nowrap px-3 py-2.5 text-xs font-medium uppercase tracking-wide text-gray-500 ${
                  column.align === "right" ? "text-right" : "text-left"
                }`}
                style={{ width: column.width, minWidth: column.width }}>
                {column.label}
              </th>
            ))}
            <th style={{ width: "150px", minWidth: "150px" }} />
          </tr>
        </thead>
        <tbody>
          {isLoading ? (
            <tr>
              <td colSpan={columns.length + 1} className="py-20 text-center">
                <div className="inline-flex items-center gap-2 text-gray-400">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Đang tải...
                </div>
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + 1}
                className="py-20 text-center text-gray-400">
                Không có phiếu phù hợp
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row.id}
                className={`border-b align-top transition-colors ${
                  highlightId === row.id ? "bg-brand-soft" : "hover:bg-gray-50"
                } ${row.status === "CANCELLED" ? "opacity-60" : ""}`}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-3 py-2.5 ${
                      column.align === "right"
                        ? "whitespace-nowrap text-right tabular-nums"
                        : ""
                    }`}>
                    {column.render(row)}
                  </td>
                ))}
                <td className="px-3 py-2.5">
                  {(() => {
                    const editBlock = editBlockReason(row);
                    const cancelBlock = cancelBlockReason(row);
                    return (
                      <div className="flex justify-end gap-1.5">
                        {/* Nút khóa vẫn hiện, rê chuột xem lý do. */}
                        <span title={editBlock || "Sửa phiếu xe"}>
                          <button
                            type="button"
                            disabled={Boolean(editBlock)}
                            onClick={() => onEdit(row)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent">
                            <FileText className="h-3.5 w-3.5" />
                            Sửa
                          </button>
                        </span>
                        <span title={cancelBlock || "Hủy phiếu xe"}>
                          <button
                            type="button"
                            disabled={
                              Boolean(cancelBlock) || cancellingId === row.id
                            }
                            onClick={() => onCancel(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1.5 text-xs text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent">
                            {cancellingId === row.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Ban className="h-3.5 w-3.5" />
                            )}
                            Hủy
                          </button>
                        </span>
                      </div>
                    );
                  })()}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
