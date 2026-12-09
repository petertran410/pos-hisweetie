"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, X } from "lucide-react";
import type { InternalFundDailyClosing } from "@/lib/api/internal-fund";
import { InternalFinanceDateField } from "@/components/internal-finance/InternalFinanceDateField";
import {
  useCloseInternalFundDay,
  useInternalFundDailyClosing,
  useInternalFundSummary,
} from "@/lib/hooks/useInternalFund";
import { entryHref } from "@/lib/internal-fund/entry-href";
import { formatCurrency } from "@/lib/utils";

const dayLabel = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
};

const money = (value: number | string | null | undefined) =>
  value === null || value === undefined ? "-" : formatCurrency(value);

// Ô nhập tiền: chỉ giữ chữ số (và dấu âm), hiện kèm dấu phân cách hàng nghìn.
const formatInput = (value: string) => {
  const negative = value.trim().startsWith("-");
  const digits = value.replace(/\D/g, "");
  if (!digits) return negative ? "-" : "";
  return `${negative ? "-" : ""}${Number(digits).toLocaleString("vi-VN")}`;
};
const parseInput = (value: string) => {
  const digits = value.replace(/\D/g, "");
  if (!digits) return undefined;
  return Number(digits) * (value.trim().startsWith("-") ? -1 : 1);
};
const toInput = (value: number | string | null | undefined) =>
  value === null || value === undefined
    ? ""
    : formatInput(String(Math.round(Number(value))));

const STATUS: Record<string, { label: string; className: string }> = {
  MATCHED: { label: "Khớp", className: "bg-green-100 text-green-700" },
  MISMATCHED: { label: "Lệch quỹ", className: "bg-red-100 text-red-700" },
  PENDING: { label: "Chưa nhập", className: "bg-gray-100 text-gray-500" },
};

const TH =
  "whitespace-nowrap px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-gray-500";

const SYSTEM_HINT = "Chỉ gồm phiếu đã ghi quỹ (Approval đã duyệt)";
// Ghi chú đặt sau tên nhóm cột: hai góc nhìn sau / trước khi Approval duyệt.
const SYSTEM_NOTE = "(sau duyệt Approval)";
const CHECKED_NOTE = "(trước duyệt Approval)";
const NOTE = "font-normal normal-case tracking-normal text-gray-400";
const CHECKED_HINT =
  "Hệ thống + phiếu chi đủ 2 tick Quản lý kho & Kế toán kho chưa ghi quỹ, tính vào ngày chi của phiếu (như sau khi Approval duyệt)";

/** Cuối kỳ kế toán nhập trừ cuối kỳ đem so; chưa nhập thì null. */
const diffOf = (
  row: InternalFundDailyClosing,
  closing: number | string | null | undefined,
) =>
  row.actualClosingBalance === null || closing === null || closing === undefined
    ? null
    : Number(row.actualClosingBalance) - Number(closing);

/** Tiền chờ duyệt tính dồn tới hết ngày: phần cuối kỳ hệ thống còn thiếu. */
const pendingTotalOf = (row: InternalFundDailyClosing) =>
  row.checkedClosingBalance === undefined
    ? 0
    : Math.round(
        Number(row.systemClosingBalance) - Number(row.checkedClosingBalance),
      );

/**
 * Chốt sổ quỹ hàng ngày: người dùng tạo dòng và nhập số của mình; số hệ
 * thống tính từ sổ quỹ đặt cạnh để đối soát.
 */
export function FundClosingTable({
  rows,
  isLoading,
  canEdit,
  branchId,
  creating,
  onCreateClose,
  isMobile = false,
}: {
  /** Điện thoại: thẻ từng ngày thay cho bảng hai phía. */
  isMobile?: boolean;
  rows: InternalFundDailyClosing[];
  isLoading: boolean;
  /** Được nhập số đối soát của kế toán. */
  canEdit: boolean;
  /** Quỹ đang xem; chốt sổ mới được tạo cho quỹ này. */
  branchId: number;
  /** Đang mở hộp "Tạo chốt sổ" (nút nằm ở thanh công cụ của trang). */
  creating: boolean;
  onCreateClose: () => void;
}) {
  const [editing, setEditing] = useState<InternalFundDailyClosing | null>(null);

  const list = isMobile ? (
    <div className="space-y-3">
      {isLoading ? (
        <div className="py-16 text-center text-gray-400">
          <Loader2 className="mx-auto h-5 w-5 animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <div className="py-16 text-center text-sm text-gray-400">
          Chưa có chốt sổ nào
        </div>
      ) : (
        rows.map((row) => {
          const status = STATUS[row.reconciliationStatus] || STATUS.PENDING;
          const diff = diffOf(row, row.systemClosingBalance);
          const checkedStatus =
            STATUS[row.checkedStatus ?? ""] || STATUS.PENDING;
          const checkedDiff = diffOf(row, row.checkedClosingBalance);
          return (
            <button
              key={`${row.branchId}-${row.closingDate}`}
              type="button"
              onClick={() => setEditing(row)}
              className="block w-full rounded-2xl border border-gray-100 bg-white p-3.5 text-left shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-gray-900">
                  {dayLabel(row.closingDate)}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${status.className}`}>
                  {status.label}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-gray-50 p-2">
                  <div className="text-gray-500">Kế toán nhập</div>
                  <div className="mt-0.5 text-sm font-semibold text-gray-900">
                    {money(row.actualClosingBalance)}
                  </div>
                  <div className="text-gray-500">
                    Thu {money(row.actualReceipt)} · Chi{" "}
                    {money(row.actualExpense)}
                  </div>
                </div>
                <div className="rounded-lg bg-gray-50 p-2">
                  <div className="text-gray-500">
                    Hệ thống{" "}
                    <span className="text-gray-400">{SYSTEM_NOTE}</span>
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-gray-900">
                    {money(row.systemClosingBalance)}
                  </div>
                  <div className="text-gray-500">
                    Thu {money(row.systemReceipt)} · Chi{" "}
                    {money(row.systemExpense)}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-gray-500">Chênh lệch</span>
                <span
                  className={
                    diff ? "font-semibold text-red-600" : "text-gray-500"
                  }>
                  {diff === null ? "-" : formatCurrency(diff)}
                </span>
              </div>
              <div className="mt-2 rounded-lg bg-gray-50 p-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">
                    Theo đồng kiểm{" "}
                    <span className="text-gray-400">{CHECKED_NOTE}</span>
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${checkedStatus.className}`}>
                    {checkedStatus.label}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-900">
                    {money(row.checkedClosingBalance)}
                  </span>
                  <span
                    className={
                      checkedDiff
                        ? "font-semibold text-red-600"
                        : "text-gray-500"
                    }>
                    {checkedDiff === null ? "-" : formatCurrency(checkedDiff)}
                  </span>
                </div>
                <div className="text-gray-500">
                  Chi chờ duyệt {money(row.checkedPendingExpense)}
                </div>
              </div>
              {row.notes && (
                <div className="mt-1 line-clamp-2 whitespace-pre-line text-xs text-gray-600">
                  {row.notes}
                </div>
              )}
            </button>
          );
        })
      )}
    </div>
  ) : null;

  return (
    <>
      {list || (
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-gray-50">
              <tr>
                <th rowSpan={2} className={`${TH} text-left`}>
                  Ngày
                </th>
                <th colSpan={4} className={`${TH} border-l text-center`}>
                  Kế toán nhập
                </th>
                <th
                  colSpan={4}
                  title={SYSTEM_HINT}
                  className={`${TH} border-l text-center`}>
                  Hệ thống <span className={NOTE}>{SYSTEM_NOTE}</span>
                </th>
                <th rowSpan={2} className={`${TH} border-l text-right`}>
                  Chênh lệch
                </th>
                <th rowSpan={2} className={`${TH} text-left`}>
                  Kiểm tra
                </th>
                <th
                  colSpan={4}
                  title={CHECKED_HINT}
                  className={`${TH} border-l text-center`}>
                  Theo đồng kiểm <span className={NOTE}>{CHECKED_NOTE}</span>
                </th>
                <th rowSpan={2} className={`${TH} border-l text-left`}>
                  Ghi chú
                </th>
              </tr>
              <tr>
                {[0, 1].flatMap((group) =>
                  ["Đầu kỳ", "Thu", "Chi", "Cuối kỳ"].map((label, index) => (
                    <th
                      key={`${group}-${label}`}
                      className={`${TH} text-right ${index === 0 ? "border-l" : ""}`}>
                      {label}
                    </th>
                  )),
                )}
                <th className={`${TH} border-l text-right`}>Chi chờ duyệt</th>
                <th className={`${TH} text-right`}>Cuối kỳ</th>
                <th className={`${TH} text-right`}>Chênh lệch</th>
                <th className={`${TH} text-left`}>Kiểm tra</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={16} className="py-16 text-center text-gray-400">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={16} className="py-16 text-center text-gray-400">
                    Chưa có chốt sổ nào
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const status =
                    STATUS[row.reconciliationStatus] || STATUS.PENDING;
                  const diff = diffOf(row, row.systemClosingBalance);
                  const checkedStatus =
                    STATUS[row.checkedStatus ?? ""] || STATUS.PENDING;
                  const checkedDiff = diffOf(row, row.checkedClosingBalance);
                  const pending = Number(row.checkedPendingExpense || 0);
                  const pendingTotal = pendingTotalOf(row);
                  return (
                    <tr
                      key={`${row.branchId}-${row.closingDate}`}
                      onClick={() => setEditing(row)}
                      className="cursor-pointer border-b transition-colors hover:bg-gray-50">
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-gray-900">
                        {dayLabel(row.closingDate)}
                      </td>
                      {[
                        row.actualOpeningBalance,
                        row.actualReceipt,
                        row.actualExpense,
                        row.actualClosingBalance,
                      ].map((value, index) => (
                        <td
                          key={`a${index}`}
                          className={`whitespace-nowrap px-4 py-2.5 text-right tabular-nums ${
                            index === 0 ? "border-l" : ""
                          } ${index === 3 ? "font-semibold text-gray-900" : "text-gray-700"}`}>
                          {money(value)}
                        </td>
                      ))}
                      {[
                        row.systemOpeningBalance,
                        row.systemReceipt,
                        row.systemExpense,
                        row.systemClosingBalance,
                      ].map((value, index) => (
                        <td
                          key={`s${index}`}
                          className={`whitespace-nowrap px-4 py-2.5 text-right tabular-nums ${
                            index === 0 ? "border-l" : ""
                          } ${index === 3 ? "font-semibold text-gray-900" : "text-gray-500"}`}>
                          {money(value)}
                        </td>
                      ))}
                      <td
                        className={`whitespace-nowrap border-l px-4 py-2.5 text-right tabular-nums ${
                          diff ? "font-semibold text-red-600" : "text-gray-500"
                        }`}>
                        {diff === null ? "-" : formatCurrency(diff)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                      <td
                        title={
                          pendingTotal && pendingTotal !== pending
                            ? `Tính dồn tới hết ngày: ${formatCurrency(pendingTotal)}`
                            : undefined
                        }
                        className={`whitespace-nowrap border-l px-4 py-2.5 text-right tabular-nums ${
                          pending ? "text-gray-700" : "text-gray-400"
                        }`}>
                        {pending ? formatCurrency(pending) : "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-gray-900">
                        {money(row.checkedClosingBalance)}
                      </td>
                      <td
                        className={`whitespace-nowrap px-4 py-2.5 text-right tabular-nums ${
                          checkedDiff
                            ? "font-semibold text-red-600"
                            : "text-gray-500"
                        }`}>
                        {checkedDiff === null
                          ? "-"
                          : formatCurrency(checkedDiff)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${checkedStatus.className}`}>
                          {checkedStatus.label}
                        </span>
                      </td>
                      <td className="max-w-[260px] border-l px-4 py-2.5 text-xs text-gray-600">
                        <div className="line-clamp-2 whitespace-pre-line">
                          {row.notes || "-"}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <ClosingDialog
          key={`${editing.branchId}-${editing.closingDate}`}
          branchId={editing.branchId}
          row={editing}
          rows={rows}
          canEdit={canEdit}
          onClose={() => setEditing(null)}
        />
      )}
      {creating && !editing && (
        <ClosingDialog
          branchId={branchId}
          row={null}
          rows={rows}
          canEdit={canEdit}
          onClose={onCreateClose}
        />
      )}
    </>
  );
}

const todayInput = () =>
  new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

/** Hộp tạo mới (row = null, có ô chọn ngày) hoặc sửa một chốt sổ đã có. */
function ClosingDialog({
  branchId,
  row,
  rows,
  canEdit,
  onClose,
}: {
  branchId: number;
  row: InternalFundDailyClosing | null;
  rows: InternalFundDailyClosing[];
  canEdit: boolean;
  onClose: () => void;
}) {
  const save = useCloseInternalFundDay();
  const originalDate = row?.closingDate.slice(0, 10);
  const [date, setDate] = useState(originalDate || todayInput());
  const sameDay =
    rows.find(
      (item) =>
        item.branchId === branchId && item.closingDate.slice(0, 10) === date,
    ) || null;
  // Ngày đang chọn đã có chốt sổ thì sửa dòng đó thay vì tạo dòng thứ hai.
  const existing = row || sameDay;
  // Dời chốt sổ đang sửa sang ngày khác: ngày đó phải còn trống.
  const moved = Boolean(row) && date !== originalDate;
  const conflict = moved && sameDay !== null;
  const saved = useInternalFundDailyClosing(existing?.id ?? null);
  // Số hệ thống của ngày đang chọn, tính trực tiếp từ sổ quỹ.
  const summary = useInternalFundSummary({ branchId, fromDate: date });
  const system = summary.data?.[0];
  const [opening, setOpening] = useState(toInput(row?.actualOpeningBalance));
  const [receipt, setReceipt] = useState(toInput(row?.actualReceipt));
  const [expense, setExpense] = useState(toInput(row?.actualExpense));
  const [notes, setNotes] = useState(row?.notes || "");
  const pickDate = (next: string) => {
    setDate(next);
    const found = rows.find(
      (item) =>
        item.branchId === branchId && item.closingDate.slice(0, 10) === next,
    );
    setOpening(toInput(found?.actualOpeningBalance));
    setReceipt(toInput(found?.actualReceipt));
    setExpense(toInput(found?.actualExpense));
    setNotes(found?.notes || "");
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const values = [opening, receipt, expense].map(parseInput);
  const complete = values.every((value) => value !== undefined);
  const closing = complete ? values[0]! + values[1]! - values[2]! : null;
  const diff =
    closing === null || !system ? null : closing - Number(system.closing);
  const checkedDiff =
    closing === null || system?.checkedClosing === undefined
      ? null
      : closing - Number(system.checkedClosing);
  // Phần đầu kỳ đồng kiểm đã trừ thêm: phiếu chờ duyệt của các ngày trước.
  const pendingBefore =
    system?.checkedOpening === undefined
      ? 0
      : Math.round(Number(system.opening) - Number(system.checkedOpening));
  const pendingEntries = system?.pendingEntries || [];
  const fields: Array<
    [
      string,
      string,
      (value: string) => void,
      string | undefined,
      string | undefined,
    ]
  > = [
    ["Đầu kỳ", opening, setOpening, system?.opening, system?.checkedOpening],
    ["Thu", receipt, setReceipt, system?.receipt, system?.receipt],
    ["Chi", expense, setExpense, system?.expense, system?.checkedExpense],
  ];
  const GRID =
    "grid grid-cols-[56px_1fr_1fr_1fr] gap-2 sm:grid-cols-[90px_1fr_1fr_1fr] sm:gap-3";
  const log = saved.data?.log || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
      <form
        className="fin-sheet max-h-[92dvh] w-full max-w-2xl overflow-auto rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-h-[90vh] sm:rounded-xl sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (conflict) return;
          save.mutate(
            {
              id: row?.id,
              branchId,
              closingDate: date,
              actualOpeningBalance: values[0],
              actualReceipt: values[1],
              actualExpense: values[2],
              notes,
            },
            { onSuccess: onClose },
          );
        }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">
            {originalDate
              ? `Chốt sổ ngày ${dayLabel(originalDate)}`
              : "Tạo chốt sổ"}
          </h2>
          <button type="button" title="Đóng" onClick={onClose}>
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {(!row || canEdit) && (
          <div className="mb-3 max-w-[220px]">
            <InternalFinanceDateField
              variant="filter"
              label="Ngày"
              value={date}
              maxDate={todayInput()}
              // Khi sửa chỉ đổi ngày, giữ nguyên số đang nhập.
              onChange={(value) =>
                value && (row ? setDate(value) : pickDate(value))
              }
            />
            {conflict ? (
              <p className="mt-1 text-xs text-red-600">
                Ngày này đã có chốt sổ khác.
              </p>
            ) : moved ? (
              <p className="mt-1 text-xs text-amber-600">
                Lưu sẽ chuyển chốt sổ sang ngày {dayLabel(date)}.
              </p>
            ) : (
              !row &&
              existing && (
                <p className="mt-1 text-xs text-amber-600">
                  Ngày này đã có chốt sổ, lưu sẽ cập nhật dòng đó.
                </p>
              )
            )}
          </div>
        )}

        <div className="overflow-hidden rounded-lg border">
          <div
            className={`${GRID} bg-gray-50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-gray-500`}>
            <span />
            <span>Kế toán nhập</span>
            <span title={SYSTEM_HINT} className="text-right">
              Hệ thống
              <span className={`block text-[11px] ${NOTE}`}>{SYSTEM_NOTE}</span>
            </span>
            <span title={CHECKED_HINT} className="text-right">
              Theo đồng kiểm
              <span className={`block text-[11px] ${NOTE}`}>
                {CHECKED_NOTE}
              </span>
            </span>
          </div>
          {fields.map(([label, value, setValue, systemValue, checkedValue]) => (
            <div
              key={label}
              className={`${GRID} items-center border-t px-3 py-2 text-sm`}>
              <span className="font-medium text-gray-700">{label}</span>
              <input
                inputMode="numeric"
                value={value}
                disabled={!canEdit}
                onChange={(event) => setValue(formatInput(event.target.value))}
                placeholder="0"
                className="w-full rounded-lg border px-2 py-1 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-50"
              />
              <span className="text-right tabular-nums text-gray-500">
                {money(systemValue)}
              </span>
              <span className="text-right tabular-nums text-gray-500">
                {money(checkedValue)}
              </span>
            </div>
          ))}
          <div
            className={`${GRID} items-center border-t bg-gray-50 px-3 py-2 text-sm font-semibold`}>
            <span className="text-gray-700">Cuối kỳ</span>
            <span className="pr-2 text-right tabular-nums text-gray-900">
              {closing === null ? "-" : formatCurrency(closing)}
            </span>
            <span className="text-right tabular-nums text-gray-900">
              {money(system?.closing)}
            </span>
            <span className="text-right tabular-nums text-gray-900">
              {money(system?.checkedClosing)}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-gray-500">
            Chênh lệch: Hệ thống{" "}
            <strong className={diff ? "text-red-600" : "text-green-700"}>
              {diff === null ? "-" : formatCurrency(diff)}
            </strong>
            {" · "}Đồng kiểm{" "}
            <strong className={checkedDiff ? "text-red-600" : "text-green-700"}>
              {checkedDiff === null ? "-" : formatCurrency(checkedDiff)}
            </strong>
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setOpening(toInput(system?.opening));
                setReceipt(toInput(system?.receipt));
                setExpense(toInput(system?.expense));
              }}
              className="text-sm font-medium text-brand hover:underline">
              Điền theo số hệ thống
            </button>
          )}
        </div>

        {(pendingEntries.length > 0 || pendingBefore > 0) && (
          <div className="mt-3 overflow-hidden rounded-lg border">
            <div className="bg-gray-50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-gray-500">
              Phiếu đồng kiểm chưa ghi quỹ ngày {dayLabel(date)} (
              {pendingEntries.length})
            </div>
            {pendingEntries.length > 0 && (
              <div className="max-h-48 divide-y overflow-auto text-sm">
                {pendingEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3 px-3 py-1.5">
                    <Link
                      href={entryHref({ ...entry, direction: "EXPENSE" })}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 font-mono text-xs text-brand hover:underline">
                      {entry.code}
                    </Link>
                    <span className="min-w-0 flex-1 truncate text-gray-600">
                      {entry.description || "-"}
                    </span>
                    <span className="shrink-0 tabular-nums text-red-600">
                      {formatCurrency(entry.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {pendingBefore > 0 && (
              <p className="border-t px-3 py-2 text-xs text-gray-500">
                Đầu kỳ đồng kiểm đã trừ {formatCurrency(pendingBefore)} của
                phiếu chờ duyệt các ngày trước.
              </p>
            )}
          </div>
        )}

        <label className="mt-3 block text-sm font-medium text-gray-700">
          Ghi chú
          <textarea
            value={notes}
            disabled={!canEdit}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            className="mt-2 w-full rounded-lg border px-2 py-1.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-brand disabled:bg-gray-50"
          />
        </label>

        {log.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-gray-800">Lịch sử lưu</h3>
            <div className="mt-1 divide-y text-xs text-gray-600">
              {log.map((item, index) => {
                const entry = item as Record<string, unknown>;
                const actual = Array.isArray(entry.actual) ? entry.actual : [];
                const system = Array.isArray(entry.system) ? entry.system : [];
                return (
                  <div
                    key={index}
                    className="flex flex-wrap justify-between gap-2 py-1.5">
                    <span>
                      {entry.capturedAt
                        ? new Date(String(entry.capturedAt)).toLocaleString(
                            "vi-VN",
                          )
                        : ""}
                    </span>
                    <span>
                      Kế toán {money(actual[3] as number | null)} · Hệ thống{" "}
                      {money(system[3] as number | null)}
                      {typeof entry.movedFrom === "string" &&
                        ` · Đổi từ ngày ${dayLabel(entry.movedFrom)}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Đóng
          </button>
          {canEdit && (
            <button
              type="submit"
              disabled={save.isPending || conflict}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-dark disabled:opacity-60">
              {save.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Lưu
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
