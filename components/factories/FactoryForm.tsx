"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Factory as FactoryIcon,
  Loader2,
  Save,
  WandSparkles,
  X,
} from "lucide-react";
import {
  useCreateFactory,
  useFactory,
  useUpdateFactory,
} from "@/lib/hooks/useFactories";
import { Factory, FactoryPayload } from "@/lib/api/factories";
import { MoqInput } from "./MoqInput";
import { basisOfUnit } from "@/lib/utils/moq";
import { toast } from "sonner";
import { useSuppliers } from "@/lib/hooks/useSuppliers";
import { SearchableSelect } from "@/components/shared/SearchableSelect";

interface FactoryFormProps {
  mode: "create" | "edit";
  factoryId?: number;
  onClose?: () => void;
  /** Giá trị điền sẵn khi tạo mới (vd: mở từ ô chọn nhà máy trên phiếu). */
  defaults?: Partial<FactoryPayload>;
  /**
   * Danh sách NCC màn hình gọi đã có sẵn. Có truyền → không gọi API NCC, để
   * người có quyền nhà máy nhưng không có quyền xem NCC vẫn chọn được.
   */
  suppliers?: { id: number; name: string; code?: string | null }[];
  /** Gọi sau khi lưu thành công, ngay trước khi đóng form. */
  onSaved?: (factory: Factory) => void;
}

const INPUT_CLASS =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-soft focus:border-brand transition-all";

const COUNTRIES = [
  { code: "VN", name: "Việt Nam" },
  { code: "CN", name: "Trung Quốc" },
  { code: "TH", name: "Thái Lan" },
  { code: "ID", name: "Indonesia" },
  { code: "MY", name: "Malaysia" },
  { code: "KH", name: "Campuchia" },
];

const CURRENCIES = ["VND", "CNY", "USD", "THB"];

const STRATEGIC_LEVELS = [
  { value: "STRATEGIC", label: "Chiến lược" },
  { value: "PREFERRED", label: "Ưu tiên" },
  { value: "BACKUP", label: "Dự phòng" },
  { value: "TRIAL", label: "Thử nghiệm" },
];

export function FactoryForm({
  mode,
  factoryId,
  onClose,
  defaults,
  suppliers,
  onSaved,
}: FactoryFormProps) {
  const router = useRouter();
  const { data: existing, isLoading: loadingFactory } = useFactory(
    mode === "edit" ? factoryId : undefined
  );
  const { data: suppliersData } = useSuppliers(
    {
      pageSize: 500,
      isActive: true,
    },
    { enabled: !suppliers }
  );
  const supplierList = suppliers ?? suppliersData?.data ?? [];
  const createFactory = useCreateFactory();
  const updateFactory = useUpdateFactory();
  const [mounted, setMounted] = useState(false);
  const [form, setForm] = useState<FactoryPayload>({
    name: "",
    fullName: "",
    code: "",
    description: "",
    country: "VN",
    currency: "VND",
    contactNumber: "",
    address: "",
    supplierId: undefined,
    isActive: true,
    strategicLevel: "",
    wechat: "",
    email: "",
    moq: undefined,
    moqValue: undefined,
    moqBasis: undefined,
    moqUnit: undefined,
    moqScope: undefined,
    moqIncrement: undefined,
    productionLeadtimeDays: undefined,
    paymentTerm: "",
    ...defaults,
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mode === "edit" && existing) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm({
        code: existing.code ?? "",
        name: existing.name,
        fullName: existing.fullName ?? "",
        description: existing.description ?? "",
        country: existing.country ?? "VN",
        currency: existing.currency ?? "VND",
        contactNumber: existing.contactNumber ?? "",
        address: existing.address ?? "",
        supplierId: existing.supplierId ?? undefined,
        isActive: existing.isActive,
        strategicLevel: existing.strategicLevel ?? "",
        wechat: existing.wechat ?? "",
        email: existing.email ?? "",
        moq: existing.moq != null ? Number(existing.moq) : undefined,
        // Bản ghi cũ chỉ có `moq` → hiểu là thùng, toàn đơn.
        moqValue:
          existing.moqValue != null
            ? Number(existing.moqValue)
            : existing.moq != null
              ? Number(existing.moq)
              : undefined,
        moqBasis: existing.moqBasis ?? undefined,
        moqUnit: existing.moqUnit ?? undefined,
        moqScope: existing.moqScope ?? undefined,
        moqIncrement:
          existing.moqIncrement != null
            ? Number(existing.moqIncrement)
            : undefined,
        productionLeadtimeDays: existing.productionLeadtimeDays ?? undefined,
        paymentTerm: existing.paymentTerm ?? "",
      });
    }
  }, [mode, existing]);

  const closeForm = () => {
    if (onClose) {
      onClose();
      return;
    }
    router.push("/san-pham/nha-may");
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("Tên nhà máy không được để trống");
      return;
    }

    const payload: FactoryPayload = {
      ...form,
      code: form.code?.trim() || null,
      name: form.name.trim(),
      fullName: form.fullName?.trim() || null,
      description: form.description?.trim() || null,
      country: form.country || null,
      currency: form.currency || "VND",
      contactNumber: form.contactNumber?.trim() || null,
      address: form.address?.trim() || null,
      supplierId: form.supplierId || null,
      // Field thương mại + logistics: chuỗi rỗng → null để không lưu rác.
      strategicLevel: form.strategicLevel?.trim() || null,
      wechat: form.wechat?.trim() || null,
      email: form.email?.trim() || null,
      // Giữ `moq` đồng bộ với `moqValue` để API/báo cáo cũ vẫn đọc được.
      moq: form.moqValue ?? null,
      moqValue: form.moqValue ?? null,
      moqBasis: form.moqValue == null ? null : (form.moqBasis ?? "QUANTITY"),
      moqUnit: form.moqValue == null ? null : (form.moqUnit ?? "CARTON"),
       moqScope: form.moqValue == null ? null : (form.moqScope ?? "PER_ORDER"),
       moqIncrement: form.moqValue == null ? null : (form.moqIncrement ?? null),
       productionLeadtimeDays: form.productionLeadtimeDays ?? null,
       paymentTerm: form.paymentTerm?.trim() || null,
    };

    try {
      const saved =
        mode === "create"
          ? await createFactory.mutateAsync(payload)
          : await updateFactory.mutateAsync({ id: factoryId!, data: payload });
      onSaved?.(saved);
      closeForm();
    } catch {
      // Hook hiển thị thông báo lỗi.
    }
  };

  const isSubmitting = createFactory.isPending || updateFactory.isPending;
  const formContent = (
    <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5">
        {mode === "edit" && loadingFactory ? (
          <div className="flex items-center justify-center py-16 text-sm text-gray-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2 text-brand" />
            Đang tải thông tin nhà máy...
          </div>
        ) : (
          <>
            <section>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Thông tin cơ bản</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {/*
                  Hàng 1: tên ngắn + mã đứng cạnh nhau — cả hai đều là định danh
                  và đều có dòng chú thích nên chiều cao cân nhau.
                */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Tên nhà máy <span className="text-red-500">*</span></label>
                  <input type="text" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Tên viết ngắn, VD: Greenfood" required className={INPUT_CLASS} />
                  <p className="text-xs text-gray-400 mt-1">Tên ngắn hiển thị trong bảng và form chọn nhà máy.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Mã nhà máy</label>
                  <input type="text" value={form.code ?? ""} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="VD: NM-CN-001" className={INPUT_CLASS} />
                  {form.code?.trim() ? (
                    <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                      {mode === "edit" && existing?.code
                        ? "Nhà máy đã có mã."
                        : "Mã sẽ được lưu sau khi kiểm tra trùng."}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                      <WandSparkles className="w-3.5 h-3.5 flex-shrink-0" />
                      Chưa có mã — hệ thống tự sinh dạng NM0001 khi lưu.
                    </p>
                  )}
                </div>
                {/* Tên đầy đủ thường rất dài nên cho chiếm trọn chiều ngang. */}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Tên đầy đủ</label>
                  <input type="text" value={form.fullName ?? ""} onChange={(event) => setForm({ ...form, fullName: event.target.value })} placeholder="VD: Công ty TNHH Thực phẩm Greenfood Quốc tế" className={INPUT_CLASS} />
                  <p className="text-xs text-gray-400 mt-1">Không bắt buộc. Tên pháp lý đầy đủ dùng cho hợp đồng, chứng từ.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Nhà cung cấp quản lý</label>
                  <SearchableSelect
                    value={form.supplierId ?? 0}
                    onChange={(supplierId) =>
                      setForm({
                        ...form,
                        supplierId: supplierId || undefined,
                      })
                    }
                    options={supplierList.map((supplier) => ({
                      value: supplier.id,
                      label: supplier.name,
                      sublabel: supplier.code || undefined,
                    }))}
                    placeholder="Chọn nhà cung cấp"
                    emptyLabel="— Chưa gắn —"
                    searchPlaceholder="Tìm tên hoặc mã nhà cung cấp..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Số điện thoại</label>
                  <input type="text" value={form.contactNumber ?? ""} onChange={(event) => setForm({ ...form, contactNumber: event.target.value })} placeholder="Nhập số điện thoại" className={INPUT_CLASS} />
                </div>
              </div>
            </section>

            <section className="border-t border-gray-100 pt-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Địa chỉ & giao dịch</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Quốc gia</label>
                  <select value={form.country ?? "VN"} onChange={(event) => setForm({ ...form, country: event.target.value })} className={INPUT_CLASS}>
                    {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Tiền tệ</label>
                  <select value={form.currency ?? "VND"} onChange={(event) => setForm({ ...form, currency: event.target.value })} className={INPUT_CLASS}>
                    {CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Địa chỉ</label>
                  <input type="text" value={form.address ?? ""} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="Nhập địa chỉ nhà máy" className={INPUT_CLASS} />
                </div>
              </div>
            </section>

            <section className="border-t border-gray-100 pt-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Thông tin thương mại</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Mức độ chiến lược</label>
                  <select value={form.strategicLevel ?? ""} onChange={(event) => setForm({ ...form, strategicLevel: event.target.value })} className={INPUT_CLASS}>
                    <option value="">— Chưa phân loại —</option>
                    {STRATEGIC_LEVELS.map((level) => <option key={level.value} value={level.value}>{level.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Điều khoản thanh toán</label>
                  <input type="text" value={form.paymentTerm ?? ""} onChange={(event) => setForm({ ...form, paymentTerm: event.target.value })} placeholder="VD: T/T 30% trước, 70% sau" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Wechat</label>
                  <input type="text" value={form.wechat ?? ""} onChange={(event) => setForm({ ...form, wechat: event.target.value })} placeholder="Nhập Wechat ID" className={INPUT_CLASS} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
                  <input type="email" value={form.email ?? ""} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="Nhập email" className={INPUT_CLASS} />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    MOQ mặc định
                  </label>
                  <MoqInput
                    value={{
                      value: form.moqValue ?? undefined,
                      unit: form.moqUnit ?? undefined,
                      scope: form.moqScope ?? undefined,
                      increment: form.moqIncrement ?? undefined,
                    }}
                    onChange={(next) =>
                      setForm({
                        ...form,
                        moqValue: next.value,
                        moqUnit: next.unit,
                        moqScope: next.scope,
                        moqIncrement: next.increment,
                        // Đảm bảo basis khớp với unit đã chọn.
                        moqBasis: next.unit
                          ? basisOfUnit(next.unit)
                          : undefined,
                      })
                    }
                  />
                  <p className="text-xs text-gray-400 mt-1">
                    MOQ riêng từng sản phẩm khai báo ở bảng sản phẩm bên dưới.
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                <p className="mb-2 text-sm font-medium text-blue-900">Thời gian sản xuất</p>
                <p className="mb-3 text-xs text-blue-700">
                  Nhà máy này sản xuất xong một đơn trong khoảng bao nhiêu ngày.
                  Dùng để dự báo thời điểm cần đặt lại hàng.
                </p>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Số ngày sản xuất</label>
                  <input
                    type="number"
                    min={0}
                    value={form.productionLeadtimeDays ?? ""}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        productionLeadtimeDays:
                          event.target.value === ""
                            ? undefined
                            : Number(event.target.value),
                      })
                    }
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] leading-tight text-gray-400">
                    Hệ thống tự cộng thêm 10 ngày thông quan và 10 ngày về kho gốc.
                  </p>
                </div>
              </div>
            </section>

            <section className="border-t border-gray-100 pt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Mô tả</label>
                <textarea value={form.description ?? ""} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={3} placeholder="Nhập mô tả" className={`${INPUT_CLASS} resize-none`} />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input type="checkbox" checked={form.isActive ?? true} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} className="rounded border-gray-300 text-brand focus:ring-brand" />
                Đang hoạt động
              </label>
            </section>
          </>
        )}
      </div>

      <div className="sticky bottom-0 bg-white border-t px-4 py-3 sm:px-6 sm:py-4 flex justify-end gap-2 flex-shrink-0">
        <button type="button" onClick={closeForm} className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">Bỏ qua</button>
        <button type="submit" disabled={isSubmitting || loadingFactory} className="px-4 py-2 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors">
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {isSubmitting ? "Đang lưu..." : mode === "create" ? "Tạo nhà máy" : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );

  if (!onClose) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/san-pham/nha-may" className="p-2 rounded-lg hover:bg-gray-100"><ArrowLeft className="w-5 h-5" /></Link>
          <div><h1 className="text-2xl font-semibold flex items-center gap-2"><FactoryIcon className="w-6 h-6 text-brand" />{mode === "create" ? "Thêm nhà máy" : "Sửa nhà máy"}</h1><p className="text-sm text-gray-500 mt-0.5">Quản lý thông tin nhà máy sản xuất</p></div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 min-h-[500px] flex flex-col">{formContent}</div>
      </div>
    );
  }

  if (!mounted) return null;

  return createPortal(
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl w-full sm:max-w-3xl h-[92dvh] sm:h-auto sm:max-h-[90vh] sm:m-4 flex flex-col overflow-hidden shadow-2xl">
        <div className="sticky top-0 bg-white border-b px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between z-10 flex-shrink-0">
          <h2 className="text-base sm:text-lg font-semibold text-gray-900">{mode === "create" ? "Tạo nhà máy" : "Chỉnh sửa nhà máy"}</h2>
          <button onClick={closeForm} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" type="button"><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        {formContent}
      </div>
    </div>,
    document.body
  );
}
