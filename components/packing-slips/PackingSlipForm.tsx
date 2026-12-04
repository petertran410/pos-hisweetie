"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  X,
  Camera,
  Upload,
  ChevronDown,
  FileText,
  QrCode,
  Loader2,
} from "lucide-react";
import { useBranches } from "@/lib/hooks/useBranches";
import { useInvoicesForPacking } from "@/lib/hooks/useInvoices";
import { useConsignmentsForPacking } from "@/lib/hooks/useConsignments";
import {
  uploadPackingSlipImages,
  uploadPackingSlipExpenseFiles,
  type UploadedExpenseFile,
} from "@/lib/hooks/usePackingSlips";
import { useUsersForFilter } from "@/lib/hooks/useUsers";
import { useImageUploader } from "@/lib/hooks/useImageUploader";
import { QrUploadModal } from "@/components/shared/QrUploadModal";
import { DocumentScanner } from "@/components/shared/DocumentScanner";
import { useBranchStore } from "@/lib/store/branch";
import { formatCurrency } from "@/lib/utils";
import type { PackingSlip } from "@/lib/types/packing-slip";
import { toast } from "sonner";
import { ColdCargoSelectionWarning } from "@/components/shared/ColdCargoBadge";
import type { ColdCargoItem } from "@/lib/types/cold-cargo-warning";
import type { InvoicePaymentNote } from "@/lib/types/invoice";
import { invoicePay, packingCashWarning } from "@/lib/packing/payment-note";
import { CashWarningBox } from "@/components/packing-slips/CashWarning";
import { CashNoteBadge } from "@/components/packing-slips/CashNoteBadge";
import { confirmAction } from "@/lib/chat/confirm";
import {
  PackageStepper,
  PackagesPromptModal,
  isInPackagesPrompt,
  usePackagesPrompt,
} from "@/components/shared/PackagesPrompt";

interface PreselectedInvoiceLite {
  id: number;
  code: string;
  grandTotal: number;
  customer?: { id: number; name: string } | null;
  hasColdItems?: boolean;
  coldItemCount?: number;
  coldItems?: ColdCargoItem[];
  paymentNote?: InvoicePaymentNote | null;
}

type DocKind = "invoice" | "consignment";
const docKey = (kind: DocKind, id: number) => `${kind}:${id}`;
const rowKey = (i: { invoiceId: number; consignmentId?: number | null }) =>
  i.consignmentId
    ? docKey("consignment", i.consignmentId)
    : docKey("invoice", i.invoiceId);

interface PackingSlipFormProps {
  packingSlip?: PackingSlip;
  onClose: () => void;
  onSubmit: (data: any) => void | Promise<void>;
  preselectedInvoiceIds?: number[];
  preselectedBranchId?: number | null;
  /** Thông tin hóa đơn chọn sẵn để hiển thị chip ngay, không phụ thuộc fetch lại */
  preselectedInvoices?: PreselectedInvoiceLite[];
  enableDocumentQrScanner?: boolean;
}

export function PackingSlipForm({
  packingSlip,
  onClose,
  onSubmit,
  preselectedInvoiceIds = [],
  preselectedBranchId = null,
  preselectedInvoices = [],
  enableDocumentQrScanner = false,
}: PackingSlipFormProps) {
  const { selectedBranch: currentBranch } = useBranchStore();
  const { data: branches } = useBranches();
  const [branchId, setBranchId] = useState(
    packingSlip?.branchId ??
      preselectedBranchId ??
      (enableDocumentQrScanner ? currentBranch?.id : undefined) ??
      0
  );
  // 1 báo đơn chứa được cả hóa đơn lẫn phiếu ký gửi → khoá chọn `${kind}:${id}` (id 2 bảng có thể trùng)
  const [selectedKeys, setSelectedKeys] = useState<string[]>(
    () =>
      packingSlip?.invoices?.map(rowKey) ||
      preselectedInvoiceIds.map((id) => docKey("invoice", id))
  );
  // Phiếu ký gửi đã xuất kho lúc tạo báo đơn → không thêm / bớt khi sửa phiếu
  const lockedKeys = useMemo(
    () =>
      new Set(
        (packingSlip?.invoices ?? [])
          .filter((i) => i.consignmentId)
          .map(rowKey)
      ),
    [packingSlip]
  );

  useEffect(() => {
    if (
      enableDocumentQrScanner &&
      !packingSlip &&
      !preselectedBranchId &&
      branchId === 0 &&
      currentBranch?.id
    ) {
      setBranchId(currentBranch.id);
    }
  }, [
    branchId,
    currentBranch?.id,
    enableDocumentQrScanner,
    packingSlip,
    preselectedBranchId,
  ]);

  // Loại chứng từ để báo đơn: hóa đơn hoặc phiếu ký gửi.
  // Chỉ có phiếu ký gửi → ảnh lưu folder ky-gui (như trước); có hóa đơn → bao-don
  const imageFolder =
    selectedKeys.length > 0 &&
    selectedKeys.every((k) => k.startsWith("consignment:"))
      ? "ky-gui"
      : "bao-don";

  // Cache thông tin các hóa đơn đã chọn để chip hiển thị bền vững
  // khi server filter theo search trả về list khác
  type InvoiceLite = {
    kind: DocKind;
    id: number;
    code: string;
    grandTotal: number;
    customer?: { id: number; name: string } | null;
    packingCount?: number;
    hasColdItems?: boolean;
    coldItemCount?: number;
    coldItems?: ColdCargoItem[];
    paymentNote?: InvoicePaymentNote | null;
  };
  const [selectedInvoiceCache, setSelectedInvoiceCache] = useState<
    Record<string, InvoiceLite>
  >(() => {
    const init: Record<string, InvoiceLite> = {};
    packingSlip?.invoices?.forEach((i) => {
      if (i.consignment) {
        init[docKey("consignment", i.consignment.id)] = {
          kind: "consignment",
          id: i.consignment.id,
          code: i.consignment.code,
          grandTotal: i.consignment.grandTotal,
          customer: i.consignment.customer ?? null,
        };
      } else if (i.invoice) {
        init[docKey("invoice", i.invoiceId)] = {
          kind: "invoice",
          id: i.invoice.id,
          code: i.invoice.code,
          grandTotal: i.invoice.grandTotal,
          customer: i.invoice.customer ?? null,
        };
      }
    });
    // Seed từ hóa đơn chọn sẵn (preselect) để chip hiển thị ngay
    preselectedInvoices.forEach((inv) => {
      const key = docKey("invoice", inv.id);
      if (!init[key]) {
        init[key] = {
          kind: "invoice",
          id: inv.id,
          code: inv.code,
          grandTotal: inv.grandTotal,
          customer: inv.customer ?? null,
          hasColdItems: inv.hasColdItems,
          coldItemCount: inv.coldItemCount,
          coldItems: inv.coldItems,
          paymentNote: inv.paymentNote ?? null,
        };
      }
    });
    return init;
  });
  // Số kiện từng hoá đơn / phiếu ký gửi (theo khoá chọn); báo đơn cũ 1 chứng từ chưa có → lấy tổng số kiện
  const [packagesByKey, setPackagesByKey] = useState<Record<string, number>>(
    () => {
      const rows = packingSlip?.invoices ?? [];
      const init: Record<string, number> = {};
      rows.forEach((i) => {
        if (i.numberOfPackages) init[rowKey(i)] = i.numberOfPackages;
      });
      if (
        rows.length === 1 &&
        !Object.keys(init).length &&
        packingSlip?.numberOfPackages
      )
        init[rowKey(rows[0])] = packingSlip.numberOfPackages;
      return init;
    }
  );
  // Chọn chứng từ (tick / quét QR) → hộp nhập số kiện; quét liên tục thì xếp hàng lần lượt
  const pkgPrompt = usePackagesPrompt(packagesByKey, setPackagesByKey);
  // Phiếu mới để trống: người tạo phiếu tự chọn (giống trang bán hàng).
  // Sửa phiếu cũ thì giữ nguyên giá trị đã lưu.
  const [paymentMethod, setPaymentMethod] = useState<string>(
    packingSlip?.paymentMethod || ""
  );
  const [cashAmount, setCashAmount] = useState(
    Number(packingSlip?.cashAmount) || 0
  );
  const [note, setNote] = useState(packingSlip?.note || "");

  const [hasFeeGuiBen, setHasFeeGuiBen] = useState(
    packingSlip?.hasFeeGuiBen || false
  );
  const [feeGuiBen, setFeeGuiBen] = useState(
    Number(packingSlip?.feeGuiBen) || 0
  );
  const [hasFeeGrab, setHasFeeGrab] = useState(
    packingSlip?.hasFeeGrab || false
  );
  const [feeGrab, setFeeGrab] = useState(Number(packingSlip?.feeGrab) || 0);
  const [hasCuocGuiHang, setHasCuocGuiHang] = useState(
    packingSlip?.hasCuocGuiHang || false
  );
  const [cuocGuiHang, setCuocGuiHang] = useState(
    Number(packingSlip?.cuocGuiHang) || 0
  );
  const [hasCuocNhanHang, setHasCuocNhanHang] = useState(
    packingSlip?.hasCuocNhanHang || false
  );
  const [cuocNhanHang, setCuocNhanHang] = useState(
    Number(packingSlip?.cuocNhanHang) || 0
  );

  // Người chi tiền (optional, single-select, có search)
  const [expensePayerId, setExpensePayerId] = useState<number | null>(
    packingSlip?.expensePayerId ?? null
  );
  const [showPayerDropdown, setShowPayerDropdown] = useState(false);
  const [payerSearch, setPayerSearch] = useState("");
  const payerDropdownRef = useRef<HTMLDivElement>(null);
  const { data: users } = useUsersForFilter();
  const selectedPayer = useMemo(
    () => users?.find((u) => u.id === expensePayerId) || null,
    [users, expensePayerId]
  );
  const filteredUsers = useMemo(() => {
    const list = users || [];
    const q = payerSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) => u.name.toLowerCase().includes(q));
  }, [users, payerSearch]);

  // Chứng từ chi phí (image / pdf / doc / xls / ...)
  const [expenseFiles, setExpenseFiles] = useState<UploadedExpenseFile[]>(
    packingSlip?.expenseFiles?.map((f) => ({
      fileUrl: f.fileUrl,
      fileName: f.fileName ?? "",
      fileType: f.fileType ?? "",
      fileSize: f.fileSize ?? 0,
    })) || []
  );
  const [isUploadingExpense, setIsUploadingExpense] = useState(false);
  const [showExpenseQrModal, setShowExpenseQrModal] = useState(false);

  const handleExpenseQrUploaded = (urls: string[]) => {
    if (urls.length === 0) return;
    const mapped: UploadedExpenseFile[] = urls.map((url) => ({
      fileUrl: url,
      fileName: url.split("/").pop() || "",
      fileType: "image/*",
      fileSize: 0,
    }));
    setExpenseFiles((prev) => [...prev, ...mapped]);
  };

  const hasAnyFee =
    hasFeeGuiBen || hasFeeGrab || hasCuocGuiHang || hasCuocNhanHang;

  const isImageFile = (file: UploadedExpenseFile) => {
    if (file.fileType?.startsWith("image/")) return true;
    return /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.fileUrl);
  };

  const parseFormattedNumber = (value: string): number => {
    return parseFloat(value.replace(/,/g, "")) || 0;
  };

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
    (files) => uploadPackingSlipImages(files, imageFolder),
    packingSlip?.images?.map((img) => img.imageUrl) || []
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
    pkgPrompt.ask(key, false);
  };

  const [showBranchDropdown, setShowBranchDropdown] = useState(false);
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [debouncedInvoiceSearch, setDebouncedInvoiceSearch] = useState("");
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
      packingType: "giao-hang",
    },
  );

  const { data: consignmentsData } = useConsignmentsForPacking(
    {
      branchId: branchId || undefined,
      pageSize: 100,
      search: debouncedInvoiceSearch || undefined,
    },
  );

  const toLite = (
    inv: Omit<InvoiceLite, "kind">,
    kind: DocKind
  ): InvoiceLite => ({
    kind,
    id: inv.id,
    code: inv.code,
    grandTotal: inv.grandTotal,
    customer: inv.customer ?? null,
    packingCount: inv.packingCount,
    hasColdItems: inv.hasColdItems,
    coldItemCount: inv.coldItemCount,
    coldItems: inv.coldItems,
    paymentNote: inv.paymentNote ?? null,
  });
  const availableInvoices: InvoiceLite[] = [
    ...(invoicesData?.data || []).map((inv) => toLite(inv, "invoice")),
    ...((consignmentsData?.data as any[]) || []).map((c) =>
      toLite(c, "consignment")
    ),
  ];
  const selectedBranch = branches?.find((b) => b.id === branchId);
  const activeBranches = useMemo(
    () => (branches || []).filter((b) => b.isActive),
    [branches]
  );

  // Backfill cache cho các hóa đơn được chọn sẵn (preselect) nhưng chưa có
  // thông tin để hiển thị chip. Lấy từ list server trả về theo branch.
  useEffect(() => {
    const missing = selectedKeys.filter((key) => !selectedInvoiceCache[key]);
    if (missing.length === 0 || availableInvoices.length === 0) return;
    const found: Record<string, InvoiceLite> = {};
    for (const key of missing) {
      const inv = availableInvoices.find((i) => docKey(i.kind, i.id) === key);
      if (inv) found[key] = inv;
    }
    if (Object.keys(found).length > 0) {
      setSelectedInvoiceCache((prev) => ({ ...prev, ...found }));
    }
  }, [selectedKeys, selectedInvoiceCache, availableInvoices]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        branchDropdownRef.current &&
        !branchDropdownRef.current.contains(event.target as Node)
      ) {
        setShowBranchDropdown(false);
      }
      if (
        invoiceDropdownRef.current &&
        !invoiceDropdownRef.current.contains(event.target as Node) &&
        !isInPackagesPrompt(event.target)
      ) {
        setShowInvoiceDropdown(false);
      }
      if (
        payerDropdownRef.current &&
        !payerDropdownRef.current.contains(event.target as Node)
      ) {
        setShowPayerDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleExpenseFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    e.target.value = "";
    setIsUploadingExpense(true);
    try {
      const { files: uploaded, errors } =
        await uploadPackingSlipExpenseFiles(fileList);
      if (uploaded.length > 0) {
        setExpenseFiles((prev) => [...prev, ...uploaded]);
      }
      if (errors.length === 0) {
        toast.success(`Upload ${uploaded.length} file thành công`);
      } else if (uploaded.length > 0) {
        toast.success(
          `Upload ${uploaded.length}/${fileList.length} file thành công`
        );
        // Hiển thị thông báo lỗi đầu tiên cho dễ debug
        toast.error(`${errors[0].originalname}: ${errors[0].reason}`);
      } else {
        toast.error(errors[0]?.reason || "Upload file thất bại");
      }
    } catch {
      toast.error("Upload file thất bại");
    } finally {
      setIsUploadingExpense(false);
    }
  };

  const removeExpenseFile = (index: number) => {
    setExpenseFiles(expenseFiles.filter((_, i) => i !== index));
  };

  const toggleInvoice = (key: string) => {
    if (selectedKeys.includes(key)) {
      if (lockedKeys.has(key)) {
        toast.error(
          "Phiếu ký gửi đã xuất kho khi tạo báo đơn, không bỏ được khi sửa"
        );
        return;
      }
      setSelectedKeys(selectedKeys.filter((k) => k !== key));
      pkgPrompt.drop(key);
    } else {
      const inv = availableInvoices.find((i) => docKey(i.kind, i.id) === key);
      if (packingSlip && inv?.kind === "consignment") {
        toast.error(
          "Không thêm phiếu ký gửi khi sửa báo đơn — tạo báo đơn mới"
        );
        return;
      }
      if (inv) setSelectedInvoiceCache((prev) => ({ ...prev, [key]: inv }));
      setSelectedKeys([...selectedKeys, key]);
      pkgPrompt.ask(key, true);
    }
    setInvoiceSearch("");
  };

  const selectedInvoices = selectedKeys
    .map((key) => selectedInvoiceCache[key])
    .filter(Boolean);
  // Gợi ý / cảnh báo thanh toán chỉ dựa trên hoá đơn (phiếu ký gửi không có ghi chú thanh toán)
  const selectedOnlyInvoices = selectedInvoices.filter(
    (i) => i.kind === "invoice"
  );
  // Số kiện báo đơn = tổng số kiện các chứng từ đang chọn
  const numberOfPackages = selectedKeys.reduce(
    (sum, key) => sum + (packagesByKey[key] || 0),
    0
  );

  // Thanh toán ghi trên hóa đơn chỉ để gợi ý, hệ thống không chọn sẵn hình thức.
  const invoicePayment =
    selectedOnlyInvoices.length > 0 ? invoicePay(selectedOnlyInvoices) : null;
  const payDiffers =
    !!paymentMethod &&
    !!invoicePayment &&
    (paymentMethod !== (invoicePayment.cash ? "cash" : "transfer") ||
      (invoicePayment.cash && cashAmount !== invoicePayment.amount));
  // Lệch với hóa đơn thì báo trước: lưu xong phiếu sẽ bị gắn cảnh báo ở danh sách.
  const payWarning =
    selectedOnlyInvoices.length > 0 && paymentMethod
      ? packingCashWarning(paymentMethod, cashAmount, selectedOnlyInvoices)
      : null;
  // Người dùng chọn "Tiền mặt" khi ô số tiền còn trống → điền sẵn số tiền mặt
  // ghi trên hóa đơn (giống trang bán hàng điền "Khách cần trả"), vẫn sửa được.
  const choosePaymentMethod = (method: string) => {
    setPaymentMethod(method);
    if (method === "cash" && cashAmount <= 0 && invoicePayment?.cash) {
      setCashAmount(invoicePayment.amount);
    }
  };
  const applyInvoicePayment = () => {
    if (!invoicePayment) return;
    setPaymentMethod(invoicePayment.cash ? "cash" : "transfer");
    setCashAmount(invoicePayment.cash ? invoicePayment.amount : 0);
  };

  const savingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  const resetForNextSlip = () => {
    setSelectedKeys([]);
    setSelectedInvoiceCache({});
    setPackagesByKey({});
    pkgPrompt.reset();
    setPaymentMethod("");
    setCashAmount(0);
    setNote("");
    setHasFeeGuiBen(false);
    setFeeGuiBen(0);
    setHasFeeGrab(false);
    setFeeGrab(0);
    setHasCuocGuiHang(false);
    setCuocGuiHang(0);
    setHasCuocNhanHang(false);
    setCuocNhanHang(0);
    setExpensePayerId(null);
    setExpenseFiles([]);
    setImages([]);
    setInvoiceSearch("");
    setPayerSearch("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;

    // Còn ảnh đang upload → chặn để không lưu phiếu thiếu ảnh.
    if (hasPendingImages) {
      toast.error("Đang tải ảnh, vui lòng đợi");
      return;
    }

    if (!branchId) {
      toast.error("Vui lòng chọn chi nhánh");
      return;
    }

    if (selectedKeys.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 hóa đơn hoặc phiếu ký gửi");
      return;
    }

    const missingPkg = selectedKeys.find((k) => !(packagesByKey[k] > 0));
    if (missingPkg != null) {
      toast.error(
        `Nhập số kiện cho ${selectedInvoiceCache[missingPkg]?.code ?? "chứng từ"}`
      );
      return;
    }

    if (!paymentMethod) {
      toast.error(
        "Vui lòng chọn hình thức thanh toán: chuyển khoản hoặc tiền mặt"
      );
      return;
    }

    if (paymentMethod === "cash" && cashAmount <= 0) {
      toast.error("Vui lòng nhập số tiền thanh toán");
      return;
    }

    if (hasAnyFee && !expensePayerId) {
      toast.error("Vui lòng chọn người chi khi có chi phí");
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
      numberOfPackages,
      packages: selectedKeys.map((k) => {
        const [kind, id] = k.split(":");
        return {
          [kind === "consignment" ? "consignmentId" : "invoiceId"]: Number(id),
          numberOfPackages: packagesByKey[k],
        };
      }),
      paymentMethod,
      cashAmount: paymentMethod === "cash" ? cashAmount : 0,
      hasFeeGuiBen,
      feeGuiBen: hasFeeGuiBen ? feeGuiBen : 0,
      hasFeeGrab,
      feeGrab: hasFeeGrab ? feeGrab : 0,
      hasCuocGuiHang,
      cuocGuiHang: hasCuocGuiHang ? cuocGuiHang : 0,
      hasCuocNhanHang,
      cuocNhanHang: hasCuocNhanHang ? cuocNhanHang : 0,
      expensePayerId: hasAnyFee ? expensePayerId : null,
      expenseFiles: hasAnyFee ? expenseFiles : [],
      note,
      imageUrls: images,
    };

    savingRef.current = true;
    setIsSaving(true);
    try {
      await onSubmit(data);
      if (!packingSlip) resetForNextSlip();
    } catch {
      // Trang cha đã hiện lỗi từ server.
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  // Server đã filter theo search; client không cần filter lại
  const filteredInvoices = availableInvoices;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-lg w-full sm:max-w-4xl max-h-[95vh] sm:max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-4 sm:p-6 border-b">
          <h2 className="text-xl font-semibold">
            {packingSlip ? "Cập nhật báo đơn" : "Tạo báo đơn"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Mã báo đơn
                </label>
                <input
                  type="text"
                  value={packingSlip?.code || "Tự động tạo"}
                  disabled
                  className="w-full border rounded px-3 py-2 bg-gray-50 text-gray-500"
                />
              </div>

              <div ref={branchDropdownRef}>
                <label className="block text-sm font-medium mb-2">
                  Chi nhánh <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowBranchDropdown(!showBranchDropdown)}
                    className="w-full border rounded px-3 py-2 text-left flex items-center justify-between hover:bg-gray-50">
                    <span className={!selectedBranch ? "text-gray-400" : ""}>
                      {selectedBranch ? selectedBranch.name : "Chọn chi nhánh"}
                    </span>
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  </button>

                  {showBranchDropdown && (
                    <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {activeBranches?.map((branch) => (
                        <div
                          key={branch.id}
                          onClick={() => {
                            setBranchId(branch.id);
                            setSelectedKeys([]);
                            setSelectedInvoiceCache({});
                            pkgPrompt.reset();
                            setShowBranchDropdown(false);
                          }}
                          className={`px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm ${
                            branchId === branch.id ? "bg-brand-soft" : ""
                          }`}>
                          {branch.name}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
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
                      className="inline-flex items-center gap-1 bg-brand-soft text-brand-dark px-2 py-1 rounded text-sm">
                      {invoice.code}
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
                          className="hover:bg-brand-border rounded-full w-4 h-4 flex items-center justify-center">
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
                              packingSlip &&
                              " — không thêm khi sửa báo đơn"}
                          </div>
                        )}
                        <label
                          className="flex items-center gap-3 px-3 py-2 rounded hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedKeys.includes(key)}
                            disabled={
                              lockedKeys.has(key) ||
                              (!!packingSlip &&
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
                            {typeof invoice.packingCount === "number" && (
                              <div className="text-xs text-gray-400">
                                Đã giao hàng {invoice.packingCount} lần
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
                  return (
                  <div
                    key={key}
                    className="flex items-center gap-3 px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{doc.code}</div>
                      <div className="text-xs text-gray-500 truncate">
                        {doc.customer?.name}
                      </div>
                    </div>
                    <PackageStepper
                      code={doc.code}
                      value={packagesByKey[key]}
                      onChange={(n) =>
                        setPackagesByKey((prev) => ({ ...prev, [key]: n }))
                      }
                      onZero={async () => {
                        // Về 0 → hỏi bỏ chứng từ khỏi báo đơn
                        const ok = await confirmAction(
                          `Bỏ ${doc.code} khỏi báo đơn giao hàng?`,
                          { confirmText: "Bỏ khỏi phiếu", danger: true }
                        );
                        if (ok) toggleInvoice(key);
                      }}
                      // Phiếu ký gửi đã xuất kho khi sửa báo đơn: không bỏ được → dừng ở 1
                      zeroDisabled={lockedKeys.has(key)}
                    />
                  </div>
                  );
                })}
              </div>
            )}

            <ColdCargoSelectionWarning
              invoices={selectedInvoices}
              fallbackItems={packingSlip?.coldItems || []}
            />

            <div>
              <label className="block text-sm font-medium mb-2">
                Số kiện <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formatCurrency(numberOfPackages)}
                readOnly
                className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm bg-gray-50"
              />
              <p className="text-xs text-gray-500 mt-1">
                Tổng số kiện các hoá đơn / phiếu ký gửi
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Hình ảnh</label>
              <div className="flex flex-wrap gap-3">
                {images.map((url, index) => (
                  <div key={index} className="relative w-24 h-24">
                    <img
                      src={url}
                      alt=""
                      className="w-full h-full object-cover rounded border cursor-pointer"
                      onClick={() => setPreviewImage(url)}
                    />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center">
                      ×
                    </button>
                  </div>
                ))}

                {/* Ảnh đang upload: hiện ngay từ blob local, mờ + spinner. */}
                {pendingImages.map((p) => (
                  <div key={p.id} className="relative w-24 h-24">
                    <img
                      src={p.previewUrl}
                      alt=""
                      className="w-full h-full object-cover rounded border opacity-60"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-brand animate-spin" />
                    </div>
                  </div>
                ))}

                <label className="w-24 h-24 border-2 border-dashed rounded flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Upload className="w-6 h-6 text-gray-400" />
                  <span className="text-xs text-gray-400 mt-1">Upload</span>
                </label>

                <label className="w-24 h-24 border-2 border-dashed rounded flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Camera className="w-6 h-6 text-gray-400" />
                  <span className="text-xs text-gray-400 mt-1">Chụp</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="w-24 h-24 border-2 border-dashed rounded flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
                  <QrCode className="w-6 h-6 text-gray-400" />
                  <span className="text-xs text-gray-400 mt-1">QR</span>
                </button>
              </div>
              {isUploading && (
                <p className="text-sm text-gray-500 mt-2">Đang upload...</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Hình thức thanh toán <span className="text-red-500">*</span>
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    value="transfer"
                    checked={paymentMethod === "transfer"}
                    onChange={(e) => choosePaymentMethod(e.target.value)}
                    className="cursor-pointer"
                  />
                  <span>Chuyển khoản</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    value="cash"
                    checked={paymentMethod === "cash"}
                    onChange={(e) => choosePaymentMethod(e.target.value)}
                    className="cursor-pointer"
                  />
                  <span>Tiền mặt</span>
                </label>
              </div>

              {paymentMethod === "cash" && (
                <div className="mt-3">
                  <label className="block text-sm font-medium mb-2">
                    Tiền mặt cần thu
                  </label>
                  <input
                    type="text"
                    value={cashAmount > 0 ? formatCurrency(cashAmount) : ""}
                    onChange={(e) =>
                      setCashAmount(parseFormattedNumber(e.target.value))
                    }
                    placeholder="Nhập số tiền"
                    className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm font-bold"
                    min="0"
                  />
                </div>
              )}

              {invoicePayment && (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                  <span>
                    Theo hóa đơn:{" "}
                    {invoicePayment.cash ? (
                      <>
                        <b className="font-bold text-amber-700">
                          thu tiền mặt {formatCurrency(invoicePayment.amount)} đ
                        </b>{" "}
                        ({invoicePayment.codes.join(", ")})
                      </>
                    ) : (
                      "khách chuyển khoản"
                    )}
                  </span>
                  {payDiffers && (
                    <button
                      type="button"
                      onClick={applyInvoicePayment}
                      className="font-semibold text-brand hover:underline">
                      Dùng theo hóa đơn
                    </button>
                  )}
                </div>
              )}
              <CashWarningBox
                warning={payWarning}
                title="Khác hóa đơn: phiếu sẽ bị cảnh báo"
                className="mt-2"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Ghi chú</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 1000))}
                maxLength={1000}
                className="w-full text-md px-2 py-1.5 border rounded disabled:bg-gray-100 resize-none"
                placeholder="Nhập ghi chú..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Chi phí</label>

              {/* Người chi tiền — single-select, có search, được phép trống */}
              <div ref={payerDropdownRef} className="relative mb-3">
                <label className="block text-xs text-gray-600 mb-1">
                  Người chi
                  {hasAnyFee && <span className="text-red-500"> *</span>}
                </label>
                <div
                  className="w-full border rounded px-3 py-2 min-h-[42px] cursor-text flex items-center gap-2"
                  onClick={() => setShowPayerDropdown(true)}>
                  {selectedPayer ? (
                    <>
                      <span className="inline-flex items-center gap-1 bg-brand-soft text-brand-dark px-2 py-1 rounded text-sm">
                        {selectedPayer.name}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpensePayerId(null);
                            setPayerSearch("");
                          }}
                          className="hover:bg-brand-border rounded-full w-4 h-4 flex items-center justify-center">
                          ×
                        </button>
                      </span>
                      <input
                        type="text"
                        value={payerSearch}
                        onChange={(e) => setPayerSearch(e.target.value)}
                        onFocus={() => setShowPayerDropdown(true)}
                        placeholder=""
                        className="flex-1 outline-none min-w-[120px] bg-transparent"
                      />
                    </>
                  ) : (
                    <input
                      type="text"
                      value={payerSearch}
                      onChange={(e) => setPayerSearch(e.target.value)}
                      onFocus={() => setShowPayerDropdown(true)}
                      placeholder="Tìm và chọn người chi (tùy chọn)"
                      className="flex-1 outline-none min-w-[120px] bg-transparent"
                    />
                  )}
                  <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                </div>

                {showPayerDropdown && (
                  <div className="absolute z-50 left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg max-h-[260px] overflow-y-auto">
                    <div
                      onClick={() => {
                        setExpensePayerId(null);
                        setPayerSearch("");
                        setShowPayerDropdown(false);
                      }}
                      className="px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm text-gray-400 border-b">
                      Không chọn
                    </div>
                    {filteredUsers.length > 0 ? (
                      filteredUsers.map((u) => (
                        <div
                          key={u.id}
                          onClick={() => {
                            setExpensePayerId(u.id);
                            setPayerSearch("");
                            setShowPayerDropdown(false);
                          }}
                          className={`px-3 py-2 hover:bg-gray-50 cursor-pointer text-sm ${
                            expensePayerId === u.id ? "bg-brand-soft" : ""
                          }`}>
                          {u.name}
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

              <div className="space-y-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasFeeGuiBen}
                    onChange={(e) => setHasFeeGuiBen(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <span>Phí gửi bến</span>
                </label>
                {hasFeeGuiBen && (
                  <input
                    type="text"
                    value={formatCurrency(feeGuiBen)}
                    onChange={(e) => {
                      const value = parseFormattedNumber(e.target.value);
                      setFeeGuiBen(value);
                    }}
                    className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm"
                    placeholder="Nhập số tiền phí gửi bến"
                    min="0"
                  />
                )}

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasFeeGrab}
                    onChange={(e) => {
                      setHasFeeGrab(e.target.checked);
                    }}
                    className="cursor-pointer"
                  />
                  <span>Phí Grab</span>
                </label>
                {hasFeeGrab && (
                  <input
                    type="text"
                    value={formatCurrency(feeGrab)}
                    onChange={(e) => {
                      const value = parseFormattedNumber(e.target.value);
                      setFeeGrab(value);
                    }}
                    className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm"
                    placeholder="Nhập số tiền phí Grab"
                    min="0"
                  />
                )}

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasCuocGuiHang}
                    onChange={(e) => setHasCuocGuiHang(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <span>Cước gửi hàng</span>
                </label>
                {hasCuocGuiHang && (
                  <input
                    type="text"
                    value={formatCurrency(cuocGuiHang)}
                    onChange={(e) => {
                      const value = parseFormattedNumber(e.target.value);
                      setCuocGuiHang(value);
                    }}
                    className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm"
                    placeholder="Nhập cước gửi hàng"
                    min="0"
                  />
                )}

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={hasCuocNhanHang}
                    onChange={(e) => setHasCuocNhanHang(e.target.checked)}
                    className="cursor-pointer"
                  />
                  <span>Cước nhận hàng</span>
                </label>
                {hasCuocNhanHang && (
                  <input
                    type="text"
                    value={formatCurrency(cuocNhanHang)}
                    onChange={(e) => {
                      const value = parseFormattedNumber(e.target.value);
                      setCuocNhanHang(value);
                    }}
                    className="w-full border rounded px-3 py-3 sm:py-2 text-base sm:text-sm"
                    placeholder="Nhập cước nhận hàng"
                    min="0"
                  />
                )}
              </div>

              {/* Chứng từ chi phí — chỉ hiển thị khi tick ít nhất 1 phí */}
              {hasAnyFee && (
                <div className="mt-4 pt-4 border-t">
                  <label className="block text-sm font-medium mb-2">
                    Chứng từ chi phí
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {expenseFiles.map((file, index) => (
                      <div key={index} className="relative w-24 h-24 group">
                        {isImageFile(file) ? (
                          <img
                            src={file.fileUrl}
                            alt={file.fileName || ""}
                            className="w-full h-full object-cover rounded border cursor-pointer"
                            onClick={() => setPreviewImage(file.fileUrl)}
                          />
                        ) : (
                          <a
                            href={file.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full h-full rounded border bg-gray-50 hover:bg-gray-100 flex flex-col items-center justify-center p-2 text-center"
                            title={file.fileName || file.fileUrl}>
                            <FileText className="w-7 h-7 text-gray-500" />
                            <span className="text-[10px] text-gray-600 mt-1 line-clamp-2 break-all">
                              {file.fileName ||
                                file.fileUrl.split("/").pop() ||
                                "File"}
                            </span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => removeExpenseFile(index)}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center">
                          ×
                        </button>
                      </div>
                    ))}

                    <label
                      className={`w-24 h-24 border-2 border-dashed rounded flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 ${
                        isUploadingExpense
                          ? "opacity-50 pointer-events-none"
                          : ""
                      }`}>
                      <input
                        type="file"
                        accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt,.zip,.rar"
                        multiple
                        onChange={handleExpenseFileSelect}
                        className="hidden"
                        disabled={isUploadingExpense}
                      />
                      <Upload className="w-6 h-6 text-gray-400" />
                      <span className="text-xs text-gray-400 mt-1">Upload</span>
                    </label>

                    <label
                      className={`w-24 h-24 border-2 border-dashed rounded flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50 ${
                        isUploadingExpense
                          ? "opacity-50 pointer-events-none"
                          : ""
                      }`}>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleExpenseFileSelect}
                        className="hidden"
                        disabled={isUploadingExpense}
                      />
                      <Camera className="w-6 h-6 text-gray-400" />
                      <span className="text-xs text-gray-400 mt-1">Chụp</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowExpenseQrModal(true)}
                      className="w-24 h-24 border-2 border-dashed rounded flex flex-col items-center justify-center cursor-pointer hover:bg-gray-50">
                      <QrCode className="w-6 h-6 text-gray-400" />
                      <span className="text-xs text-gray-400 mt-1">QR</span>
                    </button>
                  </div>
                  {isUploadingExpense && (
                    <p className="text-sm text-gray-500 mt-2">Đang upload...</p>
                  )}
                  <p className="text-xs text-gray-400 mt-2">
                    Hỗ trợ ảnh, PDF, Word, Excel, CSV, TXT, ZIP
                  </p>
                </div>
              )}
            </div>
          </div>
        </form>

        <div className="border-t p-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none px-4 py-3 sm:py-2 text-base sm:text-sm border rounded hover:bg-gray-50">
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="flex-1 sm:flex-none px-4 py-3 sm:py-2 text-base sm:text-sm bg-brand text-white rounded hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed">
            {isSaving ? "Đang lưu..." : packingSlip ? "Cập nhật" : "Tạo mới"}
          </button>
        </div>
      </div>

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

      <PackagesPromptModal
        prompt={pkgPrompt}
        title={
          pkgPrompt.current != null
            ? selectedInvoiceCache[pkgPrompt.current]?.code
            : ""
        }
        subtitle={
          pkgPrompt.current != null
            ? selectedInvoiceCache[pkgPrompt.current]?.customer?.name
            : ""
        }
        onRemove={toggleInvoice}
        removeDisabled={
          pkgPrompt.current != null && lockedKeys.has(pkgPrompt.current)
        }
      />

      {enableDocumentQrScanner && showDocumentScanner && branchId > 0 && (
        <DocumentScanner
          branchId={branchId}
          documentType="any"
          packingType="packing-slip"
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

      {showExpenseQrModal && (
        <QrUploadModal
          subfolder="bao-don/chi-phi"
          onUploaded={handleExpenseQrUploaded}
          onClose={() => setShowExpenseQrModal(false)}
        />
      )}
    </div>
  );
}
