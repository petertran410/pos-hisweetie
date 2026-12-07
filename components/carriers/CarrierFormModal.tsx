"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Search, X } from "lucide-react";
import { useEscapeClose } from "@/lib/hooks/useEscapeClose";
import { useSaveCarrier } from "@/lib/hooks/useCarriers";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { AddressAutocompleteInput } from "@/components/pos/AddressAutocompleteInput";
import { useBranches } from "@/lib/hooks/useBranches";
import { useBranchStore } from "@/lib/store/branch";
import { CARRIER_TYPE_LABEL, carrierRegion, type Carrier, type CarrierInput, type CarrierType } from "@/lib/types/carrier";

type FeeKey = "feeBanTai" | "feeTaiNho" | "feeTaiLon" | "feeXeMay";
const FEES: [FeeKey, string][] = [
  ["feeBanTai", "Bán tải"],
  ["feeTaiNho", "Tải nhỏ"],
  ["feeTaiLon", "Tải lớn"],
  ["feeXeMay", "Xe máy"],
];

const money = (n: number | null) => (n === null ? "" : n.toLocaleString("vi-VN"));
const parseMoney = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d ? Number(d) : null;
};

/**
 * Thêm / sửa chành xe. Trường bắt buộc: loại, khu vực đến, tên, địa chỉ nhận hàng, SĐT; mã để trống thì tự sinh.
 * `initialName` / `initialDestinationArea` / `initialBranchId` điền sẵn khi thêm mới; `onSaved` nhận chành vừa lưu
 * (vd gắn ngay vào khách).
 */
export function CarrierFormModal({
  carrier,
  onClose,
  initialName = "",
  initialDestinationArea = "",
  initialBranchId = 0,
  onSaved,
}: {
  carrier: Carrier | null;
  onClose: () => void;
  initialName?: string;
  initialDestinationArea?: string;
  initialBranchId?: number;
  onSaved?: (saved: Carrier) => void;
}) {
  useEscapeClose(onClose);
  const save = useSaveCarrier();
  // Chi nhánh POS thuộc Sài Gòn / Hà Nội (Kho Sài Gòn, Kho Hà Nội…); mặc định chi nhánh đang chọn ở header
  const { data: allBranches } = useBranches();
  const branches = useMemo(
    () => (allBranches ?? []).filter((b) => b.isActive && carrierRegion(b)),
    [allBranches]
  );
  const headerBranchId = useBranchStore((s) => s.selectedBranch?.id);
  const [form, setForm] = useState({
    code: carrier?.code ?? "",
    branchId: carrier?.branchId ?? initialBranchId,
    type: (carrier?.type ?? "") as CarrierType | "",
    destinationArea: carrier?.destinationArea ?? initialDestinationArea,
    name: carrier?.name ?? initialName,
    yard: carrier?.yard ?? "",
    pickupAddress: carrier?.pickupAddress ?? "",
    destinationAddress: carrier?.destinationAddress ?? "",
    phone: carrier?.phone ?? "",
    cutoff: carrier?.cutoff ?? "",
    note: carrier?.note ?? "",
  });
  const [fees, setFees] = useState<Record<FeeKey, string>>({
    feeBanTai: money(carrier?.feeBanTai ?? null),
    feeTaiNho: money(carrier?.feeTaiNho ?? null),
    feeTaiLon: money(carrier?.feeTaiLon ?? null),
    feeXeMay: money(carrier?.feeXeMay ?? null),
  });
  const [submitted, setSubmitted] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const branchId =
    form.branchId ||
    (branches.some((b) => b.id === headerBranchId) ? headerBranchId! : branches[0]?.id) ||
    0;
  const branch = branches.find((b) => b.id === branchId) ?? carrier?.branch;
  const region = branch ? carrierRegion(branch) : null;
  const missing = {
    branch: !branchId,
    type: !form.type,
    destinationArea: !form.destinationArea.trim(),
    name: !form.name.trim(),
    pickupAddress: !form.pickupAddress.trim(),
    phone: !form.phone.trim(),
  };
  const invalid = Object.values(missing).some(Boolean);
  const err = (k: keyof typeof missing) => submitted && missing[k];

  const submit = () => {
    setSubmitted(true);
    if (invalid || !form.type) return;
    const data: CarrierInput = {
      code: form.code.trim() || undefined,
      branchId,
      type: form.type,
      destinationArea: form.destinationArea,
      name: form.name,
      yard: form.yard,
      pickupAddress: form.pickupAddress,
      destinationAddress: form.destinationAddress,
      phone: form.phone,
      cutoff: form.cutoff,
      note: form.note,
      feeBanTai: parseMoney(fees.feeBanTai),
      feeTaiNho: parseMoney(fees.feeTaiNho),
      feeTaiLon: parseMoney(fees.feeTaiLon),
      feeXeMay: parseMoney(fees.feeXeMay),
    };
    save.mutate(
      { id: carrier?.id, data },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
      }
    );
  };

  const input = (bad?: boolean) =>
    `w-full rounded-md border px-3 py-2 text-sm outline-none focus:border-brand ${bad ? "border-red-400 bg-red-50" : ""}`;
  const label = (text: string, required = false) => (
    <span className="mb-1 block text-[13px] font-medium text-gray-700">
      {text}
      {required && <span className="text-red-500"> *</span>}
    </span>
  );

  return createPortal(
    // Không đóng khi bấm ra ngoài (tránh mất dữ liệu đang nhập) — đóng bằng nút X / Huỷ / Esc
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={carrier ? "Sửa chành xe" : "Thêm chành xe"}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-lg bg-white"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-base font-semibold">{carrier ? `Sửa chành xe ${carrier.code}` : "Thêm chành xe"}</h2>
          <button onClick={onClose} aria-label="Đóng" className="rounded p-1.5 text-gray-500 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form
          className="grid flex-1 grid-cols-1 gap-x-4 gap-y-3 overflow-y-auto px-5 py-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            // Modal mở từ trong form khác (form khách hàng): sự kiện React đi qua portal — không để submit form ngoài
            e.stopPropagation();
            submit();
          }}>
          <label>
            {label("Mã chành xe")}
            <input className={input()} value={form.code} onChange={set("code")} placeholder={`Để trống để tự sinh (${region ? `CX${region}0001` : "CXSG0001 / CXHN0001"}…)`} maxLength={30} />
          </label>
          <div>
            {label("Chi nhánh", true)}
            <SearchableSelect
              variant="form"
              options={branches.map((b) => ({ value: String(b.id), label: b.name }))}
              value={branchId ? String(branchId) : ""}
              onChange={(v) => setForm((f) => ({ ...f, branchId: Number(v) }))}
              placeholder="— Chọn chi nhánh —"
              error={err("branch") ? "Chọn chi nhánh" : undefined}
            />
          </div>
          <div>
            {label("Loại chành", true)}
            <SearchableSelect
              variant="form"
              options={(Object.keys(CARRIER_TYPE_LABEL) as CarrierType[]).map((t) => ({ value: t, label: CARRIER_TYPE_LABEL[t] }))}
              value={form.type}
              onChange={(v) => setForm((f) => ({ ...f, type: v as CarrierType }))}
              placeholder="— Chọn loại —"
              error={err("type") ? "Chọn loại chành" : undefined}
            />
          </div>
          <label>
            {label("Khu vực đến", true)}
            <input className={input(err("destinationArea"))} value={form.destinationArea} onChange={set("destinationArea")} placeholder="vd Đắk Lắk; TP Ninh Bình, Tam Điệp" />
          </label>
          <label className="sm:col-span-2">
            {label("Tên chành", true)}
            <input className={input(err("name"))} value={form.name} onChange={set("name")} placeholder="vd Chành xe Tiến Oanh" />
          </label>
          <label>
            {label("Bến bãi")}
            <input className={input()} value={form.yard} onChange={set("yard")} placeholder="vd Cảng HN - Cua C; Bến xe Miền Đông cũ" />
          </label>
          <label>
            {label("SĐT chành", true)}
            <input className={input(err("phone"))} value={form.phone} onChange={set("phone")} placeholder="Nhiều số cách nhau dấu phẩy" />
          </label>
          <div className="sm:col-span-2">
            {label("Địa chỉ nhận hàng", true)}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
              <AddressAutocompleteInput
                value={form.pickupAddress}
                onChange={(text) => setForm((f) => ({ ...f, pickupAddress: text }))}
                onSelect={(p) => setForm((f) => ({ ...f, pickupAddress: p.formatted_address || p.description }))}
                placeholder="Gõ số nhà, tên đường để xem gợi ý"
                className={`${input(err("pickupAddress"))} pl-9 pr-9`}
              />
            </div>
            <span className="mt-1 block text-[12px] text-gray-500">
              Gõ để xem gợi ý địa chỉ (TrackAsia) · toạ độ tự sinh từ địa chỉ này khi lưu
              {carrier?.latitude != null && ` · hiện tại ${carrier.latitude.toFixed(5)}, ${carrier.longitude?.toFixed(5)}`}
            </span>
          </div>
          <label className="sm:col-span-2">
            {label("Địa chỉ điểm đến")}
            <input className={input()} value={form.destinationAddress} onChange={set("destinationAddress")} />
          </label>
          <label>
            {label("Cut-off")}
            <input className={input()} value={form.cutoff} onChange={set("cutoff")} placeholder="vd 12:00; 11h, 16h30" maxLength={100} />
          </label>
          <div className="sm:col-span-2">
            {label("Phí bến bãi theo loại xe giao (VNĐ)")}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {FEES.map(([k, l]) => (
                <label key={k} className="text-[12px] text-gray-600">
                  {l}
                  <input
                    className={input()}
                    inputMode="numeric"
                    value={fees[k]}
                    onChange={(e) => setFees((f) => ({ ...f, [k]: money(parseMoney(e.target.value)) }))}
                    placeholder="—"
                  />
                </label>
              ))}
            </div>
          </div>
          <label className="sm:col-span-2">
            {label("Ghi chú")}
            <textarea className={input()} rows={2} value={form.note} onChange={set("note")} />
          </label>
          {submitted && invalid && (
            <p className="text-[13px] text-red-600 sm:col-span-2">Nhập đủ các trường bắt buộc (*).</p>
          )}
          <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
            <button type="button" onClick={onClose} className="rounded-md bg-gray-100 px-4 py-2 text-sm hover:bg-gray-200">
              Huỷ
            </button>
            <button
              type="submit"
              disabled={save.isPending}
              className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark disabled:opacity-60">
              {save.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {carrier ? "Lưu" : "Thêm chành"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
