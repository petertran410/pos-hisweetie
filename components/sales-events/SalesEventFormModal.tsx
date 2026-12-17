"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarHeart, Search, X } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { FilterMultiSelect } from "@/components/ui/filters";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { useBranches } from "@/lib/hooks/useBranches";
import { useBankAccountsForPayment } from "@/lib/hooks/useBankAccounts";
import { useSearchCustomers } from "@/lib/hooks/useCustomers";
import {
  useSaveSalesEvent,
  useSalesEventInvoiceOptions,
  useSalesEventTransferOptions,
} from "@/lib/hooks/useSalesEvents";
import { VIETNAM_BANKS } from "@/lib/constants/vietnamBanks";
import type {
  SalesEvent,
  SalesEventBankAccount,
  SalesEventInvoiceRef,
} from "@/lib/types/sales-event";

const inputCls =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand";
const labelCls = "block text-sm font-medium text-gray-700 mb-1";

type PickedCustomer = {
  id: number;
  code: string | null;
  name: string;
  /** false = khách đã ngừng hoạt động (sự kiện cũ) */
  isActive?: boolean;
};

/** Tên chủ TK cho VietQR: viết hoa, không dấu. */
const toAccountName = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

const bankOptionsVN = VIETNAM_BANKS.map((b) => ({
  value: b.code,
  label: `${b.code} - ${b.name}`,
}));

/**
 * Tạo / sửa sự kiện bán hàng: khách chung + hàng nguồn (phiếu chuyển, hóa đơn) +
 * TK QR (trong POS hoặc nhập tay).
 */
export function SalesEventFormModal({
  event,
  onClose,
}: {
  event: SalesEvent | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(event?.name ?? "");
  const [customer, setCustomer] = useState<PickedCustomer | null>(
    event?.customer ?? null
  );
  const [branchId, setBranchId] = useState(
    event?.branchId ? String(event.branchId) : ""
  );
  const [transferIds, setTransferIds] = useState<string[]>(
    (event?.transferIds ?? []).map(String)
  );
  const [invoices, setInvoices] = useState<SalesEventInvoiceRef[]>(
    event?.invoices ?? []
  );
  const [bankAccountId, setBankAccountId] = useState(
    event?.bankAccountId ? String(event.bankAccountId) : ""
  );
  // TK QR: chọn TK trong POS hoặc nhập tay (TK không có trong POS)
  const [qrMode, setQrMode] = useState<"pos" | "manual">(
    !event?.bankAccountId && event?.qrAccountNumber ? "manual" : "pos"
  );
  const [qrBankCode, setQrBankCode] = useState(event?.qrBankCode ?? "");
  const [qrAccountNumber, setQrAccountNumber] = useState(
    event?.qrAccountNumber ?? ""
  );
  const [qrAccountHolder, setQrAccountHolder] = useState(
    event?.qrAccountHolder ?? ""
  );
  const [isActive, setIsActive] = useState(event?.isActive ?? true);
  const [note, setNote] = useState(event?.note ?? "");

  const hasDocs = !!event && event._count.orders + event._count.invoices > 0;

  const { data: branches } = useBranches();
  const { data: bankAccounts } = useBankAccountsForPayment();
  const { data: transferOptions, isLoading: loadingTransfers } =
    useSalesEventTransferOptions(branchId ? Number(branchId) : undefined);
  const save = useSaveSalesEvent();

  // Tìm khách
  const [customerInput, setCustomerInput] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setCustomerSearch(customerInput.trim()), 300);
    return () => clearTimeout(t);
  }, [customerInput]);
  const { data: customerResults, isFetching: searchingCustomers } =
    useSearchCustomers(customerSearch, {
      enabled: !customer && customerSearch.length >= 2,
    });

  // Tìm hóa đơn nguồn theo mã
  const [invoiceInput, setInvoiceInput] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setInvoiceSearch(invoiceInput.trim()), 300);
    return () => clearTimeout(t);
  }, [invoiceInput]);
  const { data: invoiceResults, isFetching: searchingInvoices } =
    useSalesEventInvoiceOptions(invoiceSearch);
  const pickedInvoiceIds = new Set(invoices.map((i) => i.id));

  // Chỉ chi nhánh đang hoạt động; sự kiện cũ có chi nhánh đã ngừng thì vẫn hiện tên để giữ lựa chọn
  const branchOptions = useMemo(() => {
    const active = (branches || [])
      .filter((b) => b.isActive)
      .map((b) => ({ value: String(b.id), label: b.name }));
    const current = event?.branch;
    if (current && !current.isActive) {
      active.push({
        value: String(current.id),
        label: `${current.name} (ngừng hoạt động)`,
      });
    }
    return active;
  }, [branches, event?.branch]);

  const bankList = useMemo(
    () => (bankAccounts || []) as SalesEventBankAccount[],
    [bankAccounts]
  );
  const bankById = useMemo(() => {
    const map = new Map<string, SalesEventBankAccount>();
    bankList.forEach((b) => map.set(String(b.id), b));
    return map;
  }, [bankList]);
  const bankOptions = useMemo(
    () =>
      bankList.map((b) => ({
        value: String(b.id),
        label: `${b.bankCode} ${b.bankName} ${b.accountNumber} ${b.accountHolder}`,
      })),
    [bankList]
  );
  const renderBankOption = (opt: { value: string; label: string }) => {
    const bank = bankById.get(opt.value);
    if (!bank) return opt.label;
    return (
      <span className="flex items-center gap-2 w-full">
        <span className="px-1.5 py-0.5 text-xs font-bold bg-brand-soft text-brand-dark rounded shrink-0">
          {bank.bankCode}
        </span>
        <span className="flex flex-col min-w-0 flex-1 text-left">
          <span className="text-sm font-medium text-gray-900 truncate">
            {bank.accountNumber} — {bank.accountHolder}
          </span>
          <span className="text-xs text-gray-500 truncate">{bank.bankName}</span>
        </span>
      </span>
    );
  };

  const transferSelectOptions = useMemo(
    () =>
      (transferOptions || []).map((t) => ({
        value: String(t.id),
        label: `${t.code} · từ ${t.fromBranchName}`,
        hint: `${t._count.details} SP${
          t.receivedDate
            ? ` · nhận ${new Date(t.receivedDate).toLocaleDateString("vi-VN")}`
            : ""
        }`,
      })),
    [transferOptions]
  );

  const manualFields = [qrBankCode, qrAccountNumber.trim(), qrAccountHolder.trim()];
  const manualFilled = manualFields.filter(Boolean).length;
  // Nhập tay: để trống cả 3 (= QR theo TK của sale) hoặc nhập đủ cả 3
  const manualOk = qrMode === "pos" || manualFilled === 0 || manualFilled === 3;
  const hasSource = transferIds.length > 0 || invoices.length > 0;

  const canSave = name.trim() && customer && branchId && hasSource && manualOk;

  const handleSave = () => {
    if (!canSave || !customer) return;
    const manual = qrMode === "manual" && manualFilled === 3;
    save.mutate(
      {
        id: event?.id,
        data: {
          name: name.trim(),
          customerId: customer.id,
          branchId: Number(branchId),
          transferIds: transferIds.map(Number),
          invoiceIds: invoices.map((i) => i.id),
          bankAccountId:
            qrMode === "pos" && bankAccountId ? Number(bankAccountId) : null,
          qrBankCode: manual ? qrBankCode : null,
          qrBankName: manual
            ? (VIETNAM_BANKS.find((b) => b.code === qrBankCode)?.name ?? null)
            : null,
          qrAccountNumber: manual ? qrAccountNumber.replace(/\s+/g, "") : null,
          qrAccountHolder: manual ? toAccountName(qrAccountHolder) : null,
          isActive,
          note: note.trim() || null,
        },
      },
      { onSuccess: onClose }
    );
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-lg w-full max-w-2xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <CalendarHeart className="w-5 h-5 text-brand" />
            {event ? "Sửa sự kiện bán hàng" : "Tạo sự kiện bán hàng"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className={labelCls}>Tên sự kiện *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Hội chợ Tết 2027 - VP Hà Nội"
                className={inputCls}
              />
            </div>

            <div className="col-span-2">
              <label className={labelCls}>Khách hàng sự kiện *</label>
              {customer ? (
                <div className="flex items-center justify-between border border-gray-200 rounded-lg px-3 py-2 text-sm">
                  <span className="truncate">
                    {customer.code} · {customer.name}
                    {customer.isActive === false ? (
                      <span className="ml-1.5 px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">
                        Ngừng hoạt động
                      </span>
                    ) : null}
                  </span>
                  {!hasDocs && (
                    <button
                      onClick={() => {
                        setCustomer(null);
                        setCustomerInput("");
                      }}
                      className="text-xs text-brand hover:underline shrink-0">
                      Đổi
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      value={customerInput}
                      onChange={(e) => setCustomerInput(e.target.value)}
                      placeholder="Mã, tên hoặc SĐT khách"
                      className={`${inputCls} pl-9`}
                    />
                  </div>
                  {customerSearch.length >= 2 && (
                    <ul className="border border-gray-200 rounded-lg max-h-48 overflow-auto">
                      {searchingCustomers && !customerResults && (
                        <li className="text-sm text-gray-500 px-3 py-2">
                          Đang tìm…
                        </li>
                      )}
                      {customerResults?.data?.length === 0 && (
                        <li className="text-sm text-gray-500 px-3 py-2">
                          Không tìm thấy khách
                        </li>
                      )}
                      {customerResults?.data?.slice(0, 20).map((c) => (
                        <li key={c.id}>
                          <button
                            onClick={() =>
                              setCustomer({ id: c.id, code: c.code, name: c.name })
                            }
                            className="w-full px-3 py-2 text-left hover:bg-gray-50">
                            <span className="block text-sm font-medium truncate">
                              {c.code} · {c.name}
                            </span>
                            {(c.contactNumber || c.phone) && (
                              <span className="block text-xs text-gray-500">
                                {c.contactNumber || c.phone}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>Chi nhánh bán *</label>
              <SearchableSelect
                variant="form"
                options={branchOptions}
                value={branchId}
                onChange={(v) => {
                  setBranchId(v);
                  setTransferIds([]);
                }}
                placeholder="Chọn chi nhánh"
                disabled={hasDocs}
              />
            </div>

            <div>
              <label className={labelCls}>Phiếu chuyển hàng (Đã nhận)</label>
              <FilterMultiSelect
                size="form"
                options={transferSelectOptions}
                values={transferIds}
                onChange={setTransferIds}
                placeholder={
                  !branchId
                    ? "Chọn chi nhánh trước"
                    : loadingTransfers
                      ? "Đang tải..."
                      : "Chọn phiếu chuyển"
                }
                searchPlaceholder="Tìm mã phiếu..."
                multiLabel={(n) => `${n} phiếu chuyển`}
              />
            </div>

            <div className="col-span-2">
              <label className={labelCls}>Hóa đơn nguồn</label>
              {invoices.length ? (
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {invoices.map((inv) => (
                    <span
                      key={inv.id}
                      className="flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">
                      {inv.code}
                      {inv.customer?.name ? (
                        <span className="text-gray-500 font-normal">
                          · {inv.customer.name}
                        </span>
                      ) : null}
                      <button
                        onClick={() =>
                          setInvoices((list) =>
                            list.filter((x) => x.id !== inv.id)
                          )
                        }
                        title="Bỏ hóa đơn này"
                        className="p-0.5 rounded hover:bg-gray-200 text-gray-500">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={invoiceInput}
                  onChange={(e) => setInvoiceInput(e.target.value)}
                  placeholder="Nhập mã hóa đơn (ít nhất 3 ký tự)"
                  className={`${inputCls} pl-9`}
                />
              </div>
              {invoiceSearch.length >= 3 && (
                <ul className="border border-gray-200 rounded-lg max-h-48 overflow-auto mt-1">
                  {searchingInvoices && !invoiceResults && (
                    <li className="text-sm text-gray-500 px-3 py-2">
                      Đang tìm…
                    </li>
                  )}
                  {invoiceResults?.length === 0 && (
                    <li className="text-sm text-gray-500 px-3 py-2">
                      Không tìm thấy hóa đơn chưa hủy nào
                    </li>
                  )}
                  {invoiceResults
                    ?.filter((inv) => !pickedInvoiceIds.has(inv.id))
                    .map((inv) => (
                      <li key={inv.id}>
                        <button
                          onClick={() => {
                            setInvoices((list) => [...list, inv]);
                            setInvoiceInput("");
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-gray-50">
                          <span className="block text-sm font-medium truncate">
                            {inv.code}
                            {inv.customer?.name ? ` · ${inv.customer.name}` : ""}
                          </span>
                          <span className="block text-xs text-gray-500">
                            {inv.branch?.name ?? ""} ·{" "}
                            {new Date(inv.purchaseDate).toLocaleDateString(
                              "vi-VN"
                            )}{" "}
                            · {inv._count.details} SP
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
              )}
              <p
                className={`text-xs mt-1 ${
                  hasSource ? "text-gray-500" : "text-red-600"
                }`}>
                Hàng nguồn của sự kiện = các phiếu chuyển + hóa đơn đã chọn (cần
                ít nhất 1). SL trên hóa đơn nguồn không tính là đã bán.
              </p>
            </div>

            <div className="col-span-2">
              <label className={labelCls}>Tài khoản ngân hàng cho QR</label>
              <div className="flex items-center gap-5 mb-2 text-sm text-gray-700">
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="qrMode"
                    checked={qrMode === "pos"}
                    onChange={() => setQrMode("pos")}
                    className="accent-brand"
                  />
                  Tài khoản trong POS
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name="qrMode"
                    checked={qrMode === "manual"}
                    onChange={() => setQrMode("manual")}
                    className="accent-brand"
                  />
                  Nhập tay
                </label>
              </div>
              {qrMode === "pos" ? (
                <SearchableSelect
                  variant="form"
                  options={bankOptions}
                  value={bankAccountId}
                  onChange={setBankAccountId}
                  placeholder="— Theo TK của sale (như cũ) —"
                  searchPlaceholder="Tìm theo mã NH, số TK, tên chủ TK..."
                  renderOption={renderBankOption}
                  clearable
                />
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <SearchableSelect
                      variant="form"
                      options={bankOptionsVN}
                      value={qrBankCode}
                      onChange={setQrBankCode}
                      placeholder="Chọn ngân hàng"
                      searchPlaceholder="Tìm ngân hàng..."
                      clearable
                    />
                  </div>
                  <input
                    value={qrAccountNumber}
                    onChange={(e) => setQrAccountNumber(e.target.value)}
                    placeholder="Số tài khoản"
                    inputMode="numeric"
                    className={inputCls}
                  />
                  <input
                    value={qrAccountHolder}
                    onChange={(e) => setQrAccountHolder(e.target.value)}
                    placeholder="Chủ tài khoản"
                    className={inputCls}
                  />
                  <p className="col-span-2 text-xs text-gray-500">
                    Chủ tài khoản tự viết hoa, bỏ dấu khi lưu. Tiền vào TK nhập tay
                    POS không tự ghi nhận (TK không kết nối SePay trong POS).
                  </p>
                  {!manualOk ? (
                    <p className="col-span-2 text-xs text-red-600">
                      Nhập đủ ngân hàng, số tài khoản và chủ tài khoản (hoặc để
                      trống cả 3 để QR theo TK của sale).
                    </p>
                  ) : null}
                </div>
              )}
              <p className="text-xs text-gray-500 mt-1">
                Mọi đơn đặt hàng / hóa đơn của sự kiện in QR thanh toán theo tài
                khoản này, không phụ thuộc người bán.
              </p>
            </div>

            <div className="col-span-2">
              <label className={labelCls}>Ghi chú</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                className={inputCls}
              />
            </div>

            <label className="col-span-2 flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-brand"
              />
              Đang bật — bán cho khách này ở chi nhánh trên chỉ được bán hàng
              có trong hàng nguồn (phiếu chuyển / hóa đơn)
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={onClose}
            className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600">
            Đóng
          </button>
          <LoadingButton
            onClick={handleSave}
            loading={save.isPending}
            disabled={!canSave}
            className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium disabled:opacity-50">
            Lưu
          </LoadingButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
