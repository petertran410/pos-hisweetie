"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  X,
  Camera,
  Upload,
  ChevronDown,
  QrCode,
  Loader2,
  Truck,
  Minus,
  Plus,
} from "lucide-react";
import { useImageUploader } from "@/lib/hooks/useImageUploader";
import { useBranches } from "@/lib/hooks/useBranches";
import { useInvoicesForPacking } from "@/lib/hooks/useInvoices";
import { useConsignmentsForPacking } from "@/lib/hooks/useConsignments";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import {
  uploadPackingLoadingImages,
  useLoadingVehicleOptions,
} from "@/lib/hooks/usePackingLoadings";
import { vehicleText } from "@/lib/internal-finance/vehicle-constants";
import { QrUploadModal } from "@/components/shared/QrUploadModal";
import { DocumentScanner } from "@/components/shared/DocumentScanner";
import { useBranchStore } from "@/lib/store/branch";
import { useAuthStore } from "@/lib/store/auth";
import { formatCurrency } from "@/lib/utils";
import { confirmAction } from "@/lib/chat/confirm";
import type { PackingLoading } from "@/lib/types/packing-loading";
import { toast } from "sonner";
import { ColdCargoSelectionWarning } from "@/components/shared/ColdCargoBadge";
import type { ColdCargoItem } from "@/lib/types/cold-cargo-warning";
import type { InvoicePaymentNote } from "@/lib/types/invoice";
import { CashNoteBadge } from "@/components/packing-slips/CashNoteBadge";
import {
  carrierLine,
  type CarrierBrief,
  type DeliveryMode,
} from "@/lib/carriers/deliveryChoice";

interface PackingLoadingFormProps {
  packingLoading?: PackingLoading;
  onClose: () => void;
  onSubmit: (data: any) => void | Promise<void>;
  preselectedInvoiceIds?: number[];
  preselectedBranchId?: number | null;
  enableDocumentQrScanner?: boolean;
}

type DocKind = "invoice" | "consignment";
const docKey = (kind: DocKind, id: number) => `${kind}:${id}`;

type CarrierDoc = {
  deliveryMode?: DeliveryMode | null;
  deliveryCarrier?: CarrierBrief | null;
};
/** Chành của chứng từ giao tới chành (null = giao tận nơi / chứng từ cũ chưa chọn) */
const carrierOf = (d: CarrierDoc) =>
  d.deliveryMode === "carrier" ? (d.deliveryCarrier ?? null) : null;
const carrierTitle = (d: CarrierDoc) => {
  const c = carrierOf(d);
  return c
    ? `Giao tới chành ${c.code} — ${carrierLine(c)}${c.destinationArea ? ` (đi ${c.destinationArea})` : ""}`
    : undefined;
};

/** Dòng chành dưới tên khách: mã · tên · bến bãi · địa chỉ nhận · tuyến */
function CarrierLine({ doc }: { doc: CarrierDoc }) {
  const c = carrierOf(doc);
  if (!c) return null;
  return (
    <div
      className="flex items-center gap-1 text-xs text-amber-700 min-w-0"
      title={carrierTitle(doc)}>
      <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        Chành {c.code} · {carrierLine(c)}
        {c.destinationArea ? ` · đi ${c.destinationArea}` : ""}
      </span>
    </div>
  );
}

export function PackingLoadingForm({
  packingLoading,
  onClose,
  onSubmit,
  preselectedInvoiceIds = [],
  preselectedBranchId = null,
  enableDocumentQrScanner = false,
}: PackingLoadingFormProps) {
  const { selectedBranch: currentBranch } = useBranchStore();
  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data: branches } = useBranches();
  const { data: users } = useUsersForFilter();
  const [branchId, setBranchId] = useState(
    packingLoading?.branchId ??
      preselectedBranchId ??
      currentBranch?.id ??
      0
  );
  // Tạo mới: mặc định người đang tạo (sửa được); sửa phiếu: giữ người loading đã lưu
  const [loadingById, setLoadingById] = useState(
    packingLoading ? packingLoading.loadingById || 0 : currentUserId || 0
  );
  const [vehicleId, setVehicleId] = useState(packingLoading?.vehicleId || 0);
  const vehicleOptions = useLoadingVehicleOptions(branchId);
  // Đổi chi nhánh → bỏ xe không thuộc chi nhánh mới
  useEffect(() => {
    if (
      vehicleId &&
      vehicleOptions.data &&
      !vehicleOptions.data.some((v) => v.id === vehicleId)
    )
      setVehicleId(0);
  }, [vehicleId, vehicleOptions.data]);
  // 1 phiếu loading chứa được cả hóa đơn lẫn phiếu ký gửi → khoá chọn `${kind}:${id}` (id 2 bảng có thể trùng)
  const [selectedKeys, setSelectedKeys] = useState<string[]>(() =>
    packingLoading?.invoices?.length
      ? packingLoading.invoices.map((i) =>
          i.consignmentId
            ? docKey("consignment", i.consignmentId)
            : docKey("invoice", i.invoiceId ?? 0)
        )
      : preselectedInvoiceIds.map((id) => docKey("invoice", id))
  );
  // Phiếu ký gửi đã xuất kho lúc tạo loading → không thêm / bớt khi sửa phiếu
  const lockedKeys = useMemo(
    () =>
      new Set(
        (packingLoading?.invoices ?? [])
          .filter((i) => i.consignmentId)
          .map((i) => docKey("consignment", i.consignmentId!))
      ),
    [packingLoading]
  );
  // Chứng từ đã có báo đơn giao hàng (đã có số kiện) → khoá ô số kiện
  const pkgLockedKeys = useMemo(
    () =>
      new Set(
        (packingLoading?.invoices ?? [])
          .filter((i) => i.hasDeliverySlip && i.numberOfPackages != null)
          .map((i) =>
            i.consignmentId
              ? docKey("consignment", i.consignmentId)
              : docKey("invoice", i.invoiceId ?? 0)
          )
      ),
    [packingLoading]
  );
  // Ảnh phiếu chỉ có ký gửi → folder ky-gui (như trước); có hóa đơn → loading
  const imageFolder =
    selectedKeys.length > 0 &&
    selectedKeys.every((k) => k.startsWith("consignment:"))
      ? "ky-gui"
      : "loading";

  // Tạo mới: mặc định chi nhánh đang chọn (store có thể hydrate sau lần render đầu)
  useEffect(() => {
    if (
      !packingLoading &&
      !preselectedBranchId &&
      branchId === 0 &&
      currentBranch?.id
    ) {
      setBranchId(currentBranch.id);
    }
  }, [
    branchId,
    currentBranch?.id,
    packingLoading,
    preselectedBranchId,
  ]);

  type InvoiceLite = {
    kind: DocKind;
    id: number;
    code: string;
    grandTotal: number;
    branchId?: number | null;
    purchaseDate?: string | null;
    customer?: { id: number; name: string } | null;
    packingCount?: number;
    hasColdItems?: boolean;
    coldItemCount?: number;
    coldItems?: ColdCargoItem[];
    paymentNote?: InvoicePaymentNote | null;
    /** Giao tới chành → hiện chành dưới tên khách */
    deliveryMode?: DeliveryMode | null;
    deliveryCarrier?: CarrierBrief | null;
  };
  const [selectedInvoiceCache, setSelectedInvoiceCache] = useState<
    Record<string, InvoiceLite>
  >(() => {
    const init: Record<string, InvoiceLite> = {};
    packingLoading?.invoices?.forEach((i) => {
      // Chứng từ trong phiếu luôn cùng chi nhánh phiếu
      const branchId = packingLoading.branchId ?? null;
      if (i.consignment) {
        init[docKey("consignment", i.consignment.id)] = {
          kind: "consignment",
          id: i.consignment.id,
          code: i.consignment.code,
          grandTotal: i.consignment.grandTotal,
          branchId,
          purchaseDate: i.consignment.consignDate,
          customer: i.consignment.customer ?? null,
          deliveryMode: i.consignment.deliveryMode ?? null,
          deliveryCarrier: i.consignment.deliveryCarrier ?? null,
        };
      } else if (i.invoice) {
        init[docKey("invoice", i.invoice.id)] = {
          kind: "invoice",
          id: i.invoice.id,
          code: i.invoice.code,
          grandTotal: i.invoice.grandTotal,
          branchId,
          purchaseDate: i.invoice.purchaseDate ?? null,
          customer: i.invoice.customer ?? null,
          deliveryMode: i.invoice.deliveryMode ?? null,
          deliveryCarrier: i.invoice.deliveryCarrier ?? null,
        };
      }
    });
    return init;
  });

  // Số kiện từng hoá đơn / phiếu ký gửi (theo khoá chọn); phiếu cũ 1 chứng từ chưa có → lấy tổng số kiện phiếu
  const [packagesByKey, setPackagesByKey] = useState<Record<string, number>>(
    () => {
      const rows = packingLoading?.invoices ?? [];
      const init: Record<string, number> = {};
      rows.forEach((i) => {
        const key = i.consignmentId
          ? docKey("consignment", i.consignmentId)
          : docKey("invoice", i.invoiceId ?? 0);
        if (i.numberOfPackages) init[key] = i.numberOfPackages;
      });
      if (
        rows.length === 1 &&
        !Object.keys(init).length &&
        packingLoading?.numberOfPackages
      ) {
        const i = rows[0];
        init[
          i.consignmentId
            ? docKey("consignment", i.consignmentId)
            : docKey("invoice", i.invoiceId ?? 0)
        ] = packingLoading.numberOfPackages;
      }
      return init;
    }
  );
  // Chọn chứng từ (tick / quét QR) → hộp nhập số kiện; quét liên tục thì xếp hàng lần lượt
  const [pkgQueue, setPkgQueue] = useState<string[]>([]);
  const [pkgDraft, setPkgDraft] = useState("");
  const pkgModalRef = useRef<HTMLDivElement>(null);
  // iOS chỉ bật bàn phím khi focus ngay trong thao tác chạm → focus ô ẩn trước, hộp mở ra chuyển focus sang ô thật
  const pkgGhostRef = useRef<HTMLInputElement>(null);
  const askPackages = (key: string, fromTap: boolean) => {
    if (fromTap) pkgGhostRef.current?.focus({ preventScroll: true });
    setPkgQueue((q) => (q.includes(key) ? q : [...q, key]));
  };
  const pkgKey = pkgQueue[0] ?? null;
  useEffect(() => {
    if (pkgKey) setPkgDraft(packagesByKey[pkgKey] ? String(packagesByKey[pkgKey]) : "");
    // chỉ điền lại khi sang chứng từ khác
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkgKey]);
  const confirmPackages = () => {
    const n = Math.floor(Number(pkgDraft));
    if (!pkgKey || !(n > 0)) return;
    setPackagesByKey((prev) => ({ ...prev, [pkgKey]: n }));
    setPkgQueue((q) => q.slice(1));
  };
  // Số kiện phiếu = tổng số kiện các chứng từ đang chọn
  const numberOfPackages = selectedKeys.reduce(
    (sum, k) => sum + (packagesByKey[k] || 0),
    0
  );
  const [note, setNote] = useState(packingLoading?.note || "");

  // Nén ảnh ở client + hiện preview local ngay khi chụp (xem useImageUploader).
  const {
    images,
    setImages,
    pendingImages,
    isUploading,
    hasPendingImages,
    handleFileSelect,
    removeImage,
  } = useImageUploader(
    // Ảnh ký gửi lưu sang folder ky-gui riêng, không lẫn với báo đơn hóa đơn.
    (files) => uploadPackingLoadingImages(files, imageFolder),
    packingLoading?.images?.map((img) => img.imageUrl) || []
  );
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showDocumentScanner, setShowDocumentScanner] = useState(false);

  const handleQrUploaded = (urls: string[]) => {
    if (urls.length > 0) {
      setImages((prev) => [...prev, ...urls]);
    }
  };

  const addScannedDocument = (document: {
    kind: DocKind;
    id: number;
    code: string;
    grandTotal: number;
    branchId: number;
    purchaseDate?: string | null;
    customer?: { id: number; name: string } | null;
    hasColdItems?: boolean;
    coldItemCount?: number;
    coldItems?: ColdCargoItem[];
    paymentNote?: InvoicePaymentNote | null;
  }) => {
    const key = docKey(document.kind, document.id);
    setSelectedInvoiceCache((prev) => ({ ...prev, [key]: document }));
    setSelectedKeys((prev) => [...prev, key]);
    setInvoiceSearch("");
    askPackages(key, false);
  };

  const [showLoadingByDropdown, setShowLoadingByDropdown] = useState(false);
  const [loadingBySearch, setLoadingBySearch] = useState("");
  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [debouncedInvoiceSearch, setDebouncedInvoiceSearch] = useState("");
  const loadingByDropdownRef = useRef<HTMLDivElement>(null);
  const branchDropdownRef = useRef<HTMLDivElement>(null);
  const invoiceDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedInvoiceSearch(invoiceSearch), 300);
    return () => clearTimeout(t);
  }, [invoiceSearch]);

  const { data: invoicesData } = useInvoicesForPacking(
    {
      branchId: branchId || undefined,
      pageSize: 100,
      search: debouncedInvoiceSearch || undefined,
      excludeDelivered: true,
      packingType: "loading",
    },
  );

  const { data: consignmentsData } = useConsignmentsForPacking(
    {
      branchId: branchId || undefined,
      pageSize: 100,
      search: debouncedInvoiceSearch || undefined,
    },
  );

  const availableInvoices: InvoiceLite[] = [
    ...(invoicesData?.data || []).map((inv) => ({
      ...inv,
      kind: "invoice" as const,
    })),
    ...((consignmentsData?.data as any[]) || []).map((c) => ({
      ...c,
      kind: "consignment" as const,
      purchaseDate: c.consignDate ?? null,
    })),
  ];
  const selectedBranch = branches?.find((b) => b.id === branchId);
  const selectedLoadingBy = users?.find((u) => u.id === loadingById);
  const activeBranches = useMemo(
    () => (branches || []).filter((b) => b.isActive),
    [branches]
  );
  const filteredLoadingByUsers = useMemo(() => {
    const list = users || [];
    const q = loadingBySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) => u.name.toLowerCase().includes(q));
  }, [users, loadingBySearch]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        loadingByDropdownRef.current &&
        !loadingByDropdownRef.current.contains(event.target as Node)
      ) {
        setShowLoadingByDropdown(false);
        setLoadingBySearch("");
      }
      if (
        branchDropdownRef.current &&
        !branchDropdownRef.current.contains(event.target as Node)
      ) {
        setShowBranchDropdown(false);
      }
      if (
        invoiceDropdownRef.current &&
        !invoiceDropdownRef.current.contains(event.target as Node) &&
        !pkgModalRef.current?.contains(event.target as Node)
      ) {
        setShowInvoiceDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleInvoice = (key: string) => {
    if (selectedKeys.includes(key)) {
      if (lockedKeys.has(key)) {
        toast.error(
          "Phiếu ký gửi đã xuất kho khi tạo loading, không bỏ được khi sửa"
        );
        return;
      }
      setSelectedKeys(selectedKeys.filter((k) => k !== key));
      setPkgQueue((q) => q.filter((k) => k !== key));
      setInvoiceSearch("");
    } else {
      const invoice = availableInvoices.find(
        (inv) => docKey(inv.kind, inv.id) === key
      );
      if (invoice) {
        if (packingLoading && invoice.kind === "consignment") {
          toast.error(
            "Không thêm phiếu ký gửi khi sửa loading — tạo phiếu loading mới"
          );
          return;
        }
        const cached: InvoiceLite = {
          kind: invoice.kind,
          id: invoice.id,
          code: invoice.code,
          grandTotal: invoice.grandTotal,
          branchId: invoice.branchId ?? null,
          purchaseDate: (invoice as any).purchaseDate ?? null,
          customer: invoice.customer ?? null,
          packingCount: invoice.packingCount,
          hasColdItems: invoice.hasColdItems,
          coldItemCount: invoice.coldItemCount,
          coldItems: invoice.coldItems,
          paymentNote: invoice.paymentNote ?? null,
          deliveryMode: invoice.deliveryMode ?? null,
          deliveryCarrier: invoice.deliveryCarrier ?? null,
        };
        if (selectedKeys.length === 0) {
          setBranchId(invoice.branchId || 0);
          setSelectedInvoiceCache((prev) => ({
            ...prev,
            [key]: cached,
          }));
          setSelectedKeys([...selectedKeys, key]);
          setInvoiceSearch("");
          askPackages(key, true);
        } else {
          const firstInvoice = selectedInvoiceCache[selectedKeys[0]];
          if (firstInvoice?.branchId !== invoice.branchId) {
            toast.error("Chỉ được chọn chứng từ cùng chi nhánh");
            return;
          }
          setSelectedInvoiceCache((prev) => ({
            ...prev,
            [key]: cached,
          }));
          setSelectedKeys([...selectedKeys, key]);
          setInvoiceSearch("");
          askPackages(key, true);
        }
      }
    }
  };

  const savingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const resetForNextSlip = () => {
    setSelectedKeys([]);
    setSelectedInvoiceCache({});
    setPackagesByKey({});
    setPkgQueue([]);
    setNote("");
    setImages([]);
    setInvoiceSearch("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;

    // Còn ảnh đang upload → chặn lưu để phiếu không bị thiếu ảnh.
    if (hasPendingImages) {
      toast.error("Đang tải ảnh lên, vui lòng đợi");
      return;
    }

    if (!loadingById) {
      toast.error("Vui lòng chọn người loading");
      return;
    }

    if (!branchId) {
      toast.error("Vui lòng chọn chi nhánh");
      return;
    }

    if (!vehicleId) {
      toast.error("Vui lòng chọn xe");
      return;
    }

    if (selectedKeys.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 hóa đơn hoặc phiếu ký gửi");
      return;
    }

    const missing = selectedKeys.find((k) => !(packagesByKey[k] > 0));
    if (missing) {
      toast.error(
        `Nhập số kiện cho ${selectedInvoiceCache[missing]?.code ?? "từng hoá đơn / phiếu ký gửi"}`
      );
      return;
    }

    const idsOf = (kind: DocKind) =>
      selectedKeys
        .filter((k) => k.startsWith(`${kind}:`))
        .map((k) => Number(k.slice(kind.length + 1)));
    const data = {
      branchId,
      invoiceIds: idsOf("invoice"),
      consignmentIds: idsOf("consignment"),
      loadingById,
      vehicleId,
      numberOfPackages,
      packages: selectedKeys.map((k) => {
        const [kind, id] = k.split(":");
        return {
          [kind === "consignment" ? "consignmentId" : "invoiceId"]: Number(id),
          numberOfPackages: packagesByKey[k],
        };
      }),
      note,
      imageUrls: images,
    };

    savingRef.current = true;
    setIsSaving(true);
    try {
      await onSubmit(data);
      if (!packingLoading) resetForNextSlip();
    } catch {
      // Trang cha đã hiện lỗi từ server.
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const selectedInvoices = selectedKeys
    .map((key) => selectedInvoiceCache[key])
    .filter(Boolean);

  // Server đã filter theo search; client không cần filter lại
  const filteredInvoices = availableInvoices;

  const uniqueCustomerNames = Array.from(
    new Set(
      selectedInvoices.map((inv) => inv.customer?.name).filter((name) => name)
    )
  ).join(", ");

  const purchaseDates = selectedInvoices
    .map((inv) =>
      inv.purchaseDate
        ? new Date(inv.purchaseDate).toLocaleDateString("vi-VN")
        : ""
    )
    .filter(Boolean)
    .join(", ");

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-lg w-full sm:max-w-4xl max-h-[95vh] sm:max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 sm:p-6 border-b">
          <h2 className="text-xl font-semibold">
            {packingLoading ? "Cập nhật loading" : "Tạo loading"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-4">
            <div ref={loadingByDropdownRef} className="relative">
              <label className="block text-sm font-medium mb-2">
                Người loading <span className="text-red-500">*</span>
              </label>
              <div
                onClick={() => setShowLoadingByDropdown(!showLoadingByDropdown)}
                className="w-full border rounded px-3 py-2 cursor-pointer flex items-center justify-between">
                <span className={!selectedLoadingBy ? "text-gray-400" : ""}>
                  {selectedLoadingBy?.name || "Chọn người loading"}
                </span>
                <ChevronDown className="w-4 h-4" />
              </div>

              {showLoadingByDropdown && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  <div className="sticky top-0 bg-white p-2 border-b">
                    <input
                      type="text"
                      autoFocus
                      value={loadingBySearch}
                      onChange={(e) => setLoadingBySearch(e.target.value)}
                      placeholder="Tìm người loading..."
                      className="w-full border rounded px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  {filteredLoadingByUsers.length > 0 ? (
                    filteredLoadingByUsers.map((user) => (
                      <div
                        key={user.id}
                        onClick={() => {
                          setLoadingById(user.id);
                          setLoadingBySearch("");
                          setShowLoadingByDropdown(false);
                        }}
                        className={`px-4 py-2 hover:bg-gray-50 cursor-pointer ${
                          user.id === loadingById ? "bg-brand-soft" : ""
                        }`}>
                        {user.name}
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-gray-500 text-sm">
                      Không tìm thấy người dùng
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Mã loading
                </label>
                <input
                  type="text"
                  value={packingLoading?.code || "Tự động tạo"}
                  disabled
                  className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm bg-gray-50 text-gray-500"
                />
              </div>

              <div ref={branchDropdownRef} className="relative">
                <label className="block text-sm font-medium mb-2">
                  Chi nhánh <span className="text-red-500">*</span>
                </label>
                <div
                  onClick={() => setShowBranchDropdown(!showBranchDropdown)}
                  className="w-full border rounded px-3 py-2 cursor-pointer bg-gray-50 flex items-center justify-between">
                  <span className={!selectedBranch ? "text-gray-400" : ""}>
                    {selectedBranch?.name || "Chọn chi nhánh"}
                  </span>
                  <ChevronDown className="w-4 h-4" />
                </div>

                {showBranchDropdown && (
                  <div className="absolute z-50 left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {activeBranches?.map((branch) => (
                      <div
                        key={branch.id}
                        onClick={() => {
                          if (selectedKeys.length > 0) {
                            toast.error(
                              "Không thể đổi chi nhánh khi đã chọn chứng từ"
                            );
                            return;
                          }
                          setBranchId(branch.id);
                          setShowBranchDropdown(false);
                        }}
                        className={`px-4 py-2 hover:bg-gray-50 cursor-pointer ${
                          branch.id === branchId ? "bg-brand-soft" : ""
                        }`}>
                        {branch.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="loadingVehicle"
                className="block text-sm font-medium mb-2">
                Xe <span className="text-red-500">*</span>
              </label>
              <select
                id="loadingVehicle"
                value={vehicleId || ""}
                onChange={(e) => setVehicleId(Number(e.target.value) || 0)}
                disabled={!branchId || vehicleOptions.isLoading}
                className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm bg-white disabled:bg-gray-50 disabled:text-gray-400">
                <option value="">
                  {!branchId
                    ? "Chọn chi nhánh trước"
                    : vehicleOptions.isLoading
                      ? "Đang tải danh sách xe…"
                      : "Chọn xe"}
                </option>
                {vehicleOptions.data?.map((v) => (
                  <option key={v.id} value={v.id}>
                    {vehicleText(v)}
                  </option>
                ))}
              </select>
              {branchId > 0 &&
                (vehicleOptions.error ? (
                  <p className="mt-1 text-xs text-red-600">
                    {(vehicleOptions.error as Error).message}
                  </p>
                ) : (
                  vehicleOptions.data?.length === 0 && (
                    <p className="mt-1 text-xs text-red-600">
                      Chi nhánh này chưa có xe đang dùng (thêm ở Tài chính → Xe
                      cộ → Danh sách xe).
                    </p>
                  )
                ))}
            </div>

            <div ref={invoiceDropdownRef} className="relative">
              <label className="block text-sm font-medium mb-2">
                <span>Hóa đơn / Phiếu ký gửi <span className="text-red-500">*</span></span>
                {enableDocumentQrScanner && branchId > 0 && (
                  <button type="button" onClick={() => setShowDocumentScanner(true)} className="ml-2 inline-flex items-center gap-1 text-brand text-xs">
                    <QrCode className="w-4 h-4" /> Quét QR
                  </button>
                )}
              </label>
              <div
                className="w-full border rounded px-3 py-2 min-h-[42px] cursor-text flex flex-wrap gap-2 items-center"
                onClick={() => setShowInvoiceDropdown(true)}>
                {selectedInvoices.map((invoice) => {
                  const key = docKey(invoice.kind, invoice.id);
                  return (
                    <span
                      key={key}
                      title={carrierTitle(invoice)}
                      className="inline-flex items-center gap-1 bg-brand-soft text-brand-dark px-2 py-1 rounded text-sm">
                      {invoice.code}
                      {carrierOf(invoice) && (
                        <Truck
                          className="w-3.5 h-3.5 text-amber-700"
                          aria-label="Giao tới chành"
                        />
                      )}
                      <CashNoteBadge
                        note={invoice.paymentNote}
                        className="ml-1"
                      />
                      {!lockedKeys.has(key) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleInvoice(key);
                          }}
                          className="hover:bg-brand-soft rounded-full w-4 h-4 flex items-center justify-center">
                          ×
                        </button>
                      )}
                    </span>
                  );
                })}
                <input
                  type="text"
                  value={invoiceSearch}
                  onChange={(e) => setInvoiceSearch(e.target.value)}
                  onFocus={() => setShowInvoiceDropdown(true)}
                  placeholder={
                    selectedInvoices.length === 0
                      ? "Chọn hóa đơn / phiếu ký gửi"
                      : ""
                  }
                  className="flex-1 outline-none min-w-[120px] bg-transparent"
                />
              </div>

              {showInvoiceDropdown && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg max-h-[300px] overflow-y-auto">
                  {filteredInvoices.length > 0 ? (
                    <div className="p-2">
                      {filteredInvoices.map((invoice, idx) => {
                        const key = docKey(invoice.kind, invoice.id);
                        const groupStart =
                          idx === 0 ||
                          filteredInvoices[idx - 1].kind !== invoice.kind;
                        return (
                        <div key={key}>
                        {groupStart && (
                          <div className="px-3 pt-2 pb-1 text-xs font-semibold uppercase text-gray-400">
                            {invoice.kind === "invoice"
                              ? "Hóa đơn"
                              : "Phiếu ký gửi"}
                            {invoice.kind === "consignment" &&
                              packingLoading &&
                              " — không thêm khi sửa loading"}
                          </div>
                        )}
                        <label
                          className="flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedKeys.includes(key)}
                            disabled={
                              lockedKeys.has(key) ||
                              (!!packingLoading &&
                                invoice.kind === "consignment" &&
                                !selectedKeys.includes(key))
                            }
                            onChange={() => toggleInvoice(key)}
                            className="cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm">
                              {invoice.code}
                            </div>
                            <div className="text-xs text-gray-500 truncate">
                              {invoice.customer?.name}
                            </div>
                            <CarrierLine doc={invoice} />
                            {typeof invoice.packingCount === "number" && (
                              <div className="text-xs text-gray-400">
                                Đã loading {invoice.packingCount} lần
                              </div>
                            )}
                            <CashNoteBadge note={invoice.paymentNote} />
                          </div>
                        </label>
                        </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-gray-500 text-sm">
                      Không tìm thấy hóa đơn / phiếu ký gửi
                    </div>
                  )}
                </div>
              )}
            </div>

            {selectedInvoices.length > 0 && (
              <div className="border rounded divide-y">
                {selectedInvoices.map((doc) => {
                  const key = docKey(doc.kind, doc.id);
                  const v = packagesByKey[key];
                  const pkgLocked = pkgLockedKeys.has(key);
                  const setPkg = (n: number) =>
                    setPackagesByKey((prev) => ({
                      ...prev,
                      [key]: Math.max(0, Math.min(99999, n)),
                    }));
                  return (
                    <div
                      key={key}
                      className="flex items-center gap-3 px-3 py-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium">{doc.code}</div>
                        <div className="text-xs text-gray-500 truncate">
                          {doc.customer?.name}
                        </div>
                        {pkgLocked && (
                          <div className="text-xs text-amber-700">
                            Đã có báo đơn giao hàng — không sửa số kiện
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-sm text-gray-600 flex-shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            if (v > 1) return setPkg(v - 1);
                            // Về 0 → hỏi bỏ chứng từ khỏi phiếu
                            const ok = await confirmAction(
                              `Bỏ ${doc.code} khỏi phiếu loading?`,
                              { confirmText: "Bỏ khỏi phiếu", danger: true }
                            );
                            if (ok) toggleInvoice(key);
                          }}
                          // Phiếu ký gửi đã xuất kho khi sửa loading: không bỏ được → dừng ở 1
                          disabled={pkgLocked || (!(v > 1) && lockedKeys.has(key))}
                          aria-label={`Giảm số kiện ${doc.code}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center border rounded hover:bg-gray-50 active:bg-gray-100 disabled:opacity-40">
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={v ? String(v) : ""}
                          onChange={(e) =>
                            setPkg(Number(e.target.value.replace(/\D/g, "")) || 0)
                          }
                          aria-label={`Số kiện ${doc.code}`}
                          placeholder="0"
                          disabled={pkgLocked}
                          className={`w-14 h-10 sm:h-8 border rounded px-1 text-base sm:text-sm text-center disabled:bg-gray-50 disabled:text-gray-500 ${
                            v > 0 ? "" : "border-red-300"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setPkg((v || 0) + 1)}
                          disabled={pkgLocked}
                          aria-label={`Tăng số kiện ${doc.code}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 flex items-center justify-center border rounded hover:bg-gray-50 active:bg-gray-100 disabled:opacity-40">
                          <Plus className="w-4 h-4" />
                        </button>
                        <span className="ml-0.5">kiện</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <ColdCargoSelectionWarning
              invoices={selectedInvoices}
              fallbackItems={packingLoading?.coldItems || []}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Tên khách hàng
                </label>
                <input
                  type="text"
                  value={uniqueCustomerNames || ""}
                  disabled
                  className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm bg-gray-50 text-gray-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Ngày</label>
                <input
                  type="text"
                  value={purchaseDates || ""}
                  disabled
                  className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm bg-gray-50 text-gray-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Số kiện <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formatCurrency(numberOfPackages)}
                readOnly
                className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm bg-gray-50 text-gray-700"
              />
              <p className="mt-1 text-xs text-gray-500">
                Tổng số kiện các hoá đơn / phiếu ký gửi
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Ghi chú</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 1000))}
                maxLength={1000}
                className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm"
                rows={3}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Hình ảnh</label>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <label className="flex-1 border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:bg-gray-50">
                    <Upload className="w-6 h-6 mx-auto mb-2 text-gray-400" />
                    <span className="text-sm text-gray-600">
                      Chọn hình từ máy
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>
                  <label className="flex-1 border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:bg-gray-50">
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <Camera className="w-6 h-6 mx-auto mb-2 text-gray-400" />
                    <span className="text-sm text-gray-600">Chụp hình</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="flex-1 border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:bg-gray-50">
                    <QrCode className="w-6 h-6 mx-auto mb-2 text-gray-400" />
                    <span className="text-sm text-gray-600">QR điện thoại</span>
                  </button>
                </div>

                {isUploading && (
                  <div className="text-center text-sm text-gray-500">
                    Đang upload...
                  </div>
                )}

                {(images.length > 0 || pendingImages.length > 0) && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {pendingImages.map((p) => (
                      <div key={p.id} className="relative">
                        <img
                          src={p.previewUrl}
                          alt=""
                          className="w-full h-24 object-cover rounded border opacity-60"
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Loader2 className="w-6 h-6 text-brand animate-spin" />
                        </div>
                      </div>
                    ))}
                    {images.map((url, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={url}
                          alt=""
                          className="w-full h-24 object-cover rounded border cursor-pointer"
                          onClick={() => setPreviewImage(url)}
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex gap-3 mt-6 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-3 sm:py-2 text-base sm:text-sm border rounded hover:bg-gray-50">
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 sm:flex-none px-4 py-3 sm:py-2 text-base sm:text-sm bg-brand text-white rounded hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed">
              {isSaving
                ? "Đang lưu..."
                : packingLoading
                  ? "Cập nhật"
                  : "Tạo mới"}
            </button>
          </div>
        </form>
      </div>

      <input
        ref={pkgGhostRef}
        type="text"
        inputMode="numeric"
        aria-hidden
        tabIndex={-1}
        className="fixed top-0 left-0 h-0 w-0 opacity-0 pointer-events-none text-base"
      />
      {pkgKey && (
        <div className="fixed inset-0 z-[80] bg-black/40 flex items-end sm:items-center justify-center sm:p-4">
          <div
            ref={pkgModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pkg-modal-title"
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-lg p-4 sm:p-5 space-y-3">
            <div>
              <h3 id="pkg-modal-title" className="text-lg font-semibold">
                Số kiện · {selectedInvoiceCache[pkgKey]?.code}
              </h3>
              <p className="text-sm text-gray-500 truncate">
                {selectedInvoiceCache[pkgKey]?.customer?.name}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setPkgDraft(String(Math.max(1, (Number(pkgDraft) || 0) - 1)))
                }
                disabled={!(Number(pkgDraft) > 1)}
                aria-label="Giảm số kiện"
                // giữ focus ở ô nhập → bàn phím không bị đóng
                onMouseDown={(e) => e.preventDefault()}
                className="w-14 h-14 flex-shrink-0 flex items-center justify-center border rounded-lg hover:bg-gray-50 active:bg-gray-100 disabled:opacity-40">
                <Minus className="w-5 h-5" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                enterKeyHint="done"
                autoFocus
                value={pkgDraft}
                onChange={(e) => setPkgDraft(e.target.value.replace(/\D/g, "").slice(0, 5))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    confirmPackages();
                  }
                }}
                aria-label="Số kiện"
                placeholder="Nhập số kiện"
                className="flex-1 min-w-0 h-14 border rounded-lg px-3 text-2xl text-center"
              />
              <button
                type="button"
                onClick={() =>
                  setPkgDraft(String(Math.min(99999, (Number(pkgDraft) || 0) + 1)))
                }
                aria-label="Tăng số kiện"
                // giữ focus ở ô nhập → bàn phím không bị đóng
                onMouseDown={(e) => e.preventDefault()}
                className="w-14 h-14 flex-shrink-0 flex items-center justify-center border rounded-lg hover:bg-gray-50 active:bg-gray-100">
                <Plus className="w-5 h-5" />
              </button>
            </div>
            {pkgQueue.length > 1 && (
              <p className="text-xs text-gray-500">
                Còn {pkgQueue.length - 1} chứng từ chờ nhập số kiện
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => toggleInvoice(pkgKey)}
                disabled={lockedKeys.has(pkgKey)}
                className="flex-1 border rounded-lg py-3 sm:py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                Bỏ chọn
              </button>
              <button
                type="button"
                onClick={confirmPackages}
                disabled={!(Number(pkgDraft) > 0)}
                className="flex-1 rounded-lg py-3 sm:py-2 bg-brand text-white font-medium disabled:opacity-50">
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}

      {previewImage && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4"
          onClick={() => setPreviewImage(null)}>
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            className="absolute top-4 right-4 text-white bg-black/50 rounded-full w-10 h-10 flex items-center justify-center text-2xl hover:bg-black/70">
            ×
          </button>
          <img
            src={previewImage}
            alt="Preview"
            className="max-w-full max-h-full object-contain rounded"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {enableDocumentQrScanner && showDocumentScanner && branchId > 0 && (
        <DocumentScanner
          branchId={branchId}
          documentType="any"
          packingType="packing-loading"
          selectedIds={selectedKeys}
          onDocument={addScannedDocument}
          onClose={() => setShowDocumentScanner(false)}
        />
      )}

      {showQrModal && (
        <QrUploadModal
          subfolder={imageFolder}
          onUploaded={handleQrUploaded}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </div>
  );
}
