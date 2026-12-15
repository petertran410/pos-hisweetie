"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/config/api";
import { RefreshCw, XCircle, Loader2, Database, ShieldCheck, Users, Package, AlertTriangle, Truck } from "lucide-react";
import { PagePermissionGuard } from "@/components/permissions/PagePermissionGuard";
import { PermissionGate } from "@/components/permissions/PermissionGate";
import { useSyncMisaDictionary } from "@/lib/hooks/useMisa";
import { useSyncSepayTransactions } from "@/lib/hooks/useSepay";
import Swal from "sweetalert2";

type CustomerLarkSyncStatus = {
  running: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  success: number | null;
  failed: number | null;
  error: string | null;
};

const CUSTOMER_LARK_SYNC_STATUS_KEY = ["lark-customer-sync-status"];

export default function SyncSettingsPage() {
  const queryClient = useQueryClient();
  const [togglingSepayFilter, setTogglingSepayFilter] = useState(false);
  const [togglingLarkCron, setTogglingLarkCron] = useState(false);
  const [togglingMisaCron, setTogglingMisaCron] = useState(false);
  const [togglingMisaTransferPush, setTogglingMisaTransferPush] =
    useState(false);

  const { data: settings, isLoading: loadingSettings } = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiClient.get("/settings"),
  });

  const updateSettings = useMutation({
    mutationFn: (data: {
      sepayFilterByAccount?: boolean;
      larkProductRetryCronEnabled?: boolean;
      misaDictionaryCronEnabled?: boolean;
      misaTransferAutoPushEnabled?: boolean;
    }) => apiClient.put("/settings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  const sepayFilterByAccount = settings?.sepayFilterByAccount ?? false;
  const larkCronEnabled = settings?.larkProductRetryCronEnabled ?? true;
  const misaCronEnabled = settings?.misaDictionaryCronEnabled ?? false;
  const misaTransferPushEnabled =
    settings?.misaTransferAutoPushEnabled ?? false;

  const handleToggleSepayFilter = async () => {
    if (!settings) return;
    setTogglingSepayFilter(true);
    try {
      await updateSettings.mutateAsync({
        sepayFilterByAccount: !settings.sepayFilterByAccount,
      });
    } finally {
      setTogglingSepayFilter(false);
    }
  };

  const handleToggleLarkCron = async () => {
    if (!settings) return;
    setTogglingLarkCron(true);
    try {
      await updateSettings.mutateAsync({
        larkProductRetryCronEnabled: !settings.larkProductRetryCronEnabled,
      });
    } finally {
      setTogglingLarkCron(false);
    }
  };

  const handleToggleMisaCron = async () => {
    if (!settings) return;
    setTogglingMisaCron(true);
    try {
      await updateSettings.mutateAsync({
        misaDictionaryCronEnabled: !settings.misaDictionaryCronEnabled,
      });
    } finally {
      setTogglingMisaCron(false);
    }
  };
  const handleToggleMisaTransferPush = async () => {
    if (!settings) return;
    setTogglingMisaTransferPush(true);
    try {
      await updateSettings.mutateAsync({
        misaTransferAutoPushEnabled: !settings.misaTransferAutoPushEnabled,
      });
    } finally {
      setTogglingMisaTransferPush(false);
    }
  };
  // ===== ĐỒNG BỘ KIOTVIET (ĐÃ TẠM ẨN) =====
  // Toàn bộ logic đồng bộ KiotViet được comment lại theo yêu cầu.
  // Giữ nguyên code để có thể bật lại sau này.
  // const queryClient = useQueryClient();
  // const [togglingSync, setTogglingSync] = useState(false);
  //
  // const { data: settings, isLoading } = useQuery({
  //   queryKey: ["settings"],
  //   queryFn: () => apiClient.get("/settings"),
  // });
  //
  // const { data: syncStatus, isLoading: isLoadingSyncStatus } = useQuery({
  //   queryKey: ["sync-kiot-status"],
  //   queryFn: () => apiClient.get("/sync-kiot/status"),
  //   refetchInterval: 10000,
  // });
  //
  // const updateSettings = useMutation({
  //   mutationFn: (data: { syncKiotEnabled: boolean }) =>
  //     apiClient.put("/settings", data),
  //   onSuccess: () => {
  //     queryClient.invalidateQueries({ queryKey: ["settings"] });
  //   },
  // });
  //
  // const handleToggleSync = async () => {
  //   if (!settings) return;
  //   setTogglingSync(true);
  //   try {
  //     await updateSettings.mutateAsync({
  //       syncKiotEnabled: !settings.syncKiotEnabled,
  //     });
  //   } finally {
  //     setTogglingSync(false);
  //   }
  // };
  //
  // const syncEnabled = settings?.syncKiotEnabled ?? true;

  const syncMisaDictionary = useSyncMisaDictionary();
  const syncSepayTransactions = useSyncSepayTransactions();

  // Đồng bộ khách hàng đang hoạt động lên Lark. Backend chạy nền (hơn 1 phút,
  // quá timeout request 30s) → web hỏi trạng thái mỗi 3s tới khi xong.
  const { data: customerSyncStatus } = useQuery({
    queryKey: CUSTOMER_LARK_SYNC_STATUS_KEY,
    queryFn: () =>
      apiClient.get<CustomerLarkSyncStatus>("/lark-sync/customers/sync-status"),
    refetchInterval: (query) => (query.state.data?.running ? 3000 : false),
  });
  const customerSyncRunning = !!customerSyncStatus?.running;
  // Chỉ hiện popup kết quả cho phiên vừa bấm trong tab này
  const watchingCustomerSync = useRef(false);

  useEffect(() => {
    if (!watchingCustomerSync.current) return;
    if (!customerSyncStatus || customerSyncStatus.running) return;
    watchingCustomerSync.current = false;
    if (customerSyncStatus.error) {
      Swal.fire({
        title: "Đồng bộ thất bại",
        text: customerSyncStatus.error,
        icon: "error",
        confirmButtonColor: "#2563eb",
      });
      return;
    }
    Swal.fire({
      title: "Đồng bộ hoàn tất",
      text: `Thành công: ${customerSyncStatus.success ?? 0} — Thất bại: ${customerSyncStatus.failed ?? 0}`,
      icon: "success",
      confirmButtonColor: "#2563eb",
    });
  }, [customerSyncStatus]);

  const syncCustomersToLark = useMutation({
    mutationFn: () =>
      apiClient.post<{
        ok: boolean;
        started: boolean;
        status: CustomerLarkSyncStatus;
      }>("/lark-sync/customers/sync-now"),
    onSuccess: (res) => {
      watchingCustomerSync.current = true;
      queryClient.setQueryData(CUSTOMER_LARK_SYNC_STATUS_KEY, res.status);
      if (!res.started) {
        Swal.fire({
          title: "Đang đồng bộ",
          text: "Đã có phiên đồng bộ khách hàng đang chạy. Kết quả sẽ hiện khi hoàn tất.",
          icon: "info",
          confirmButtonColor: "#2563eb",
        });
      }
    },
    onError: () => {
      Swal.fire({
        title: "Đồng bộ thất bại",
        text: "Không thể đồng bộ khách hàng lên Lark. Vui lòng thử lại.",
        icon: "error",
        confirmButtonColor: "#2563eb",
      });
    },
  });

  const handleSyncCustomersToLark = async () => {
    const result = await Swal.fire({
      title: "Đồng bộ khách hàng lên Lark?",
      text: "Đẩy toàn bộ khách hàng đang hoạt động lên bảng Lark (tên, mã, công nợ, tổng bán, doanh thu, địa chỉ, nhóm...). Quá trình chạy nền, có thể mất vài phút.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đồng bộ ngay",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      syncCustomersToLark.mutate();
    }
  };

  // Đồng bộ sản phẩm lên Lark
  const syncProductsToLark = useMutation({
    mutationFn: () =>
      apiClient.post<{ ok: boolean; success: number; failed: number }>(
        "/lark-sync/products/full",
      ),
    onSuccess: (res) => {
      Swal.fire({
        title: "Đồng bộ hoàn tất",
        text: `Thành công: ${res?.success ?? 0} — Thất bại: ${res?.failed ?? 0}`,
        icon: "success",
        confirmButtonColor: "#2563eb",
      });
    },
    onError: () => {
      Swal.fire({
        title: "Đồng bộ thất bại",
        text: "Không thể đồng bộ sản phẩm lên Lark. Vui lòng thử lại.",
        icon: "error",
        confirmButtonColor: "#2563eb",
      });
    },
  });

  const handleSyncProductsToLark = async () => {
    const result = await Swal.fire({
      title: "Đồng bộ sản phẩm lên Lark?",
      text: "Đẩy toàn bộ sản phẩm lên bảng Lark: mã, tên, thương hiệu, đơn vị, tồn kho & giá vốn (Kho Hà Nội, Kho Sài Gòn, Văn Phòng Hà Nội), bảng giá... Quá trình có thể mất vài phút.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đồng bộ ngay",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      syncProductsToLark.mutate();
    }
  };

  const handleSyncSepay = async () => {
    const result = await Swal.fire({
      title: "Đồng bộ giao dịch Sepay?",
      text: "Kéo toàn bộ lịch sử giao dịch từ Sepay về hệ thống để lưu trữ và đối soát. Thao tác này KHÔNG tạo phiếu thu và không ảnh hưởng đơn hàng, hóa đơn hay sổ quỹ. Quá trình có thể mất vài phút.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đồng bộ ngay",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      syncSepayTransactions.mutate();
    }
  };

  const handleSyncMisa = async () => {
    const result = await Swal.fire({
      title: "Đồng bộ danh mục Misa?",
      text: "Kéo toàn bộ danh mục (hàng hóa, kho, đối tượng kế toán, đơn vị) từ Misa về database. Quá trình có thể mất vài phút.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đồng bộ ngay",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#2563eb",
    });
    if (result.isConfirmed) {
      syncMisaDictionary.mutate();
    }
  };

  return (
    <PagePermissionGuard resource="settings" action="update">
      <div className="flex flex-col h-full">
        <div className="p-6 border-b bg-white">
          <h1 className="text-2xl font-bold">Đồng bộ dữ liệu</h1>
          <p className="text-sm text-gray-600 mt-1">
            Quản lý đồng bộ dữ liệu từ Lark, Sepay và Misa
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* ===== Cron đồng bộ sản phẩm Lark ===== */}
          <div className="bg-white rounded-lg border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    larkCronEnabled ? "bg-indigo-100" : "bg-gray-100"
                  }`}>
                  <RefreshCw
                    className={`w-6 h-6 ${
                      larkCronEnabled ? "text-indigo-600" : "text-gray-400"
                    }`}
                  />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">
                    Cron đồng bộ sản phẩm Lark
                  </h2>
                  <p className="text-sm text-gray-500 max-w-2xl">
                    {larkCronEnabled
                      ? "Đang bật — Tự động retry các sản phẩm PENDING/FAILED lên Lark mỗi 5 phút"
                      : "Đã tắt — Cron retry sản phẩm không chạy. Bạn vẫn có thể bấm 'Đồng bộ ngay' bên dưới để chạy thủ công"}
                  </p>
                </div>
              </div>

              <button
                onClick={handleToggleLarkCron}
                disabled={loadingSettings || togglingLarkCron}
                className={`shrink-0 relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  larkCronEnabled
                    ? "bg-indigo-500 focus:ring-indigo-500"
                    : "bg-gray-300 focus:ring-gray-400"
                } ${loadingSettings || togglingLarkCron ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                {togglingLarkCron ? (
                  <Loader2 className="absolute left-1/2 -translate-x-1/2 w-4 h-4 text-white animate-spin" />
                ) : (
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                      larkCronEnabled ? "translate-x-7" : "translate-x-1"
                    }`}
                  />
                )}
              </button>
            </div>

            {!larkCronEnabled && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700">
                  Khi tắt, các sản phẩm PENDING/FAILED sẽ KHÔNG được tự động
                  đẩy lên Lark. Bạn cần bấm &quot;Đồng bộ sản phẩm lên
                  Lark&quot; thủ công bên dưới hoặc bật lại cron.
                </p>
              </div>
            )}
          </div>

          {/* ===== Cron đồng bộ danh mục Misa ===== */}
          <div className="bg-white rounded-lg border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    misaCronEnabled ? "bg-brand-soft" : "bg-gray-100"
                  }`}>
                  <Database
                    className={`w-6 h-6 ${
                      misaCronEnabled ? "text-brand" : "text-gray-400"
                    }`}
                  />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">
                    Cron đồng bộ danh mục Misa
                  </h2>
                  <p className="text-sm text-gray-500 max-w-2xl">
                    {misaCronEnabled
                      ? "Đang bật — Tự động đồng bộ danh mục Misa (hàng hóa, kho, đối tượng kế toán, đơn vị tổ chức) mỗi 6 giờ"
                      : "Đã tắt — Cron Misa không chạy. Bạn vẫn có thể bấm 'Đồng bộ ngay' bên dưới để chạy thủ công"}
                  </p>
                </div>
              </div>

              <button
                onClick={handleToggleMisaCron}
                disabled={loadingSettings || togglingMisaCron}
                className={`shrink-0 relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  misaCronEnabled
                    ? "bg-brand focus:ring-brand"
                    : "bg-gray-300 focus:ring-gray-400"
                } ${loadingSettings || togglingMisaCron ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                {togglingMisaCron ? (
                  <Loader2 className="absolute left-1/2 -translate-x-1/2 w-4 h-4 text-white animate-spin" />
                ) : (
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                      misaCronEnabled ? "translate-x-7" : "translate-x-1"
                    }`}
                  />
                )}
              </button>
            </div>

            {!misaCronEnabled && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700">
                  Khi tắt, danh mục Misa (hàng hóa, kho, đối tượng, đơn vị) sẽ
                  KHÔNG được tự động đồng bộ về database. Bạn cần bấm
                  &quot;Đồng bộ danh mục Misa&quot; thủ công bên dưới hoặc bật
                  lại cron.
                </p>
              </div>
            )}
          </div>

          {/* ===== Tự đẩy phiếu chuyển hàng lên Misa ===== */}
          <div className="bg-white rounded-lg border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    misaTransferPushEnabled ? "bg-brand-soft" : "bg-gray-100"
                  }`}>
                  <Truck
                    className={`w-6 h-6 ${
                      misaTransferPushEnabled ? "text-brand" : "text-gray-400"
                    }`}
                  />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">
                    Tự đẩy phiếu chuyển hàng lên Misa
                  </h2>
                  <p className="text-sm text-gray-500 max-w-2xl">
                    {misaTransferPushEnabled
                      ? "Đang bật — Phiếu chuyển hàng chuyển sang Đang chuyển sẽ tự tạo chứng từ Xuất kho kiêm vận chuyển nội bộ trên Misa (theo SL chuyển)"
                      : "Đã tắt — Chuyển hàng không gửi gì lên Misa. Bạn vẫn có thể bấm 'Đẩy Misa' trên từng phiếu chuyển hàng"}
                  </p>
                </div>
              </div>

              <button
                onClick={handleToggleMisaTransferPush}
                disabled={loadingSettings || togglingMisaTransferPush}
                className={`shrink-0 relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  misaTransferPushEnabled
                    ? "bg-brand focus:ring-brand"
                    : "bg-gray-300 focus:ring-gray-400"
                } ${loadingSettings || togglingMisaTransferPush ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                {togglingMisaTransferPush ? (
                  <Loader2 className="absolute left-1/2 -translate-x-1/2 w-4 h-4 text-white animate-spin" />
                ) : (
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                      misaTransferPushEnabled ? "translate-x-7" : "translate-x-1"
                    }`}
                  />
                )}
              </button>
            </div>

            {misaTransferPushEnabled && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700">
                  Công tắc lưu trong database. Nếu khôi phục bản sao database
                  về máy test, hãy tắt công tắc này trước khi thử chuyển hàng, để
                  không đẩy chứng từ thật lên Misa.
                </p>
              </div>
            )}
          </div>

          {/* ===== ĐỒNG BỘ KIOTVIET (ĐÃ TẠM ẨN) =====
          {/* Toggle Section */}
          {/*
          <div className="bg-white rounded-lg border p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center ${
                    syncEnabled ? "bg-green-100" : "bg-red-100"
                  }`}>
                  {syncEnabled ? (
                    <CheckCircle2 className="w-6 h-6 text-green-600" />
                  ) : (
                    <XCircle className="w-6 h-6 text-red-600" />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Đồng bộ KiotViet</h2>
                  <p className="text-sm text-gray-500">
                    {syncEnabled
                      ? "Đang bật — Dữ liệu được đồng bộ tự động hàng ngày lúc 23:30 và qua webhook"
                      : "Đã tắt — Không nhận webhook và cron đồng bộ bị bỏ qua"}
                  </p>
                </div>
              </div>

              <button
                onClick={handleToggleSync}
                disabled={isLoading || togglingSync}
                className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  syncEnabled
                    ? "bg-green-500 focus:ring-green-500"
                    : "bg-gray-300 focus:ring-gray-400"
                } ${isLoading || togglingSync ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                {togglingSync ? (
                  <Loader2 className="absolute left-1/2 -translate-x-1/2 w-4 h-4 text-white animate-spin" />
                ) : (
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                      syncEnabled ? "translate-x-7" : "translate-x-1"
                    }`}
                  />
                )}
              </button>
            </div>

            {!syncEnabled && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-700">
                  Khi tắt đồng bộ, dữ liệu trên hệ thống sẽ không được cập nhật
                  từ KiotViet. Các webhook và cron job đều bị bỏ qua cho đến khi
                  bật lại.
                </p>
              </div>
            )}
          </div>
          */}

          {/* Sepay Transactions Sync Section */}
          <PermissionGate resource="sepay" action="sync">
          <div className="bg-white rounded-lg border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full flex items-center justify-center bg-emerald-100">
                  <Database className="w-6 h-6 text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">
                    Đồng bộ giao dịch Sepay
                  </h2>
                  <p className="text-sm text-gray-500">
                    Kéo toàn bộ lịch sử giao dịch từ Sepay về hệ thống để lưu
                    trữ và đối soát. Không tạo phiếu thu, không ảnh hưởng đơn
                    hàng / hóa đơn / sổ quỹ.
                  </p>
                </div>
              </div>

              <button
                onClick={handleSyncSepay}
                disabled={syncSepayTransactions.isPending}
                className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                {syncSepayTransactions.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang đồng bộ...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Đồng bộ ngay
                  </>
                )}
              </button>
            </div>

            {syncSepayTransactions.isSuccess &&
              syncSepayTransactions.data?.success &&
              syncSepayTransactions.data.result && (
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Tải về",
                      value: syncSepayTransactions.data.result.fetched,
                    },
                    {
                      label: "Thêm mới",
                      value: syncSepayTransactions.data.result.created,
                    },
                    {
                      label: "Cập nhật",
                      value: syncSepayTransactions.data.result.updated,
                    },
                    {
                      label: "Bỏ qua (khác TK)",
                      value: syncSepayTransactions.data.result.skipped ?? 0,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-3 bg-gray-50 border rounded-lg text-center">
                      <p className="text-xs text-gray-500">{stat.label}</p>
                      <p className="text-lg font-semibold text-gray-900">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

            {syncSepayTransactions.isError && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-sm text-red-700">
                  Đồng bộ giao dịch Sepay thất bại. Vui lòng thử lại.
                </p>
              </div>
            )}
          </div>
          </PermissionGate>

          {/* Sepay — Phân quyền theo tài khoản */}
          <PermissionGate resource="sepay" action="view">
            <div className="bg-white rounded-lg border p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center bg-emerald-100">
                    <ShieldCheck className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">
                      Phân quyền biến động số dư theo tài khoản
                    </h2>
                    <p className="text-sm text-gray-500 max-w-2xl">
                      Khi bật, mỗi nhân viên chỉ thấy giao dịch của tài khoản
                      ngân hàng được gán cho họ (cấu hình ở mục &quot;TK ngân hàng
                      sale&quot;). Admin / Super Admin vẫn xem được tất cả. Nhân
                      viên chưa được gán tài khoản sẽ không thấy giao dịch nào.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleToggleSepayFilter}
                  disabled={loadingSettings || togglingSepayFilter}
                  className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 shrink-0 ${
                    sepayFilterByAccount
                      ? "bg-emerald-500 focus:ring-emerald-500"
                      : "bg-gray-300 focus:ring-gray-400"
                  } ${loadingSettings || togglingSepayFilter ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                  {togglingSepayFilter ? (
                    <Loader2 className="absolute left-1/2 -translate-x-1/2 w-4 h-4 text-white animate-spin" />
                  ) : (
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                        sepayFilterByAccount ? "translate-x-7" : "translate-x-1"
                      }`}
                    />
                  )}
                </button>
              </div>
            </div>
          </PermissionGate>

          {/* Misa Dictionary Sync Section */}
          <div className="bg-white rounded-lg border p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full flex items-center justify-center bg-brand-soft">
                  <Database className="w-6 h-6 text-brand" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Đồng bộ danh mục Misa</h2>
                  <p className="text-sm text-gray-500">
                    Kéo danh mục từ Misa về database: hàng hóa, kho, đối tượng kế
                    toán, đơn vị tổ chức
                  </p>
                </div>
              </div>

              <button
                onClick={handleSyncMisa}
                disabled={syncMisaDictionary.isPending}
                className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                {syncMisaDictionary.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang đồng bộ...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Đồng bộ ngay
                  </>
                )}
              </button>
            </div>

            {syncMisaDictionary.isSuccess &&
              syncMisaDictionary.data?.success &&
              syncMisaDictionary.data.data && (
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    {
                      label: "Hàng hóa",
                      value: syncMisaDictionary.data.data.inventoryItems,
                    },
                    {
                      label: "Kho",
                      value: syncMisaDictionary.data.data.stocks,
                    },
                    {
                      label: "Đối tượng kế toán",
                      value: syncMisaDictionary.data.data.accountObjects,
                    },
                    {
                      label: "Đơn vị tổ chức",
                      value: syncMisaDictionary.data.data.organizationUnits,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-3 bg-gray-50 border rounded-lg text-center">
                      <p className="text-xs text-gray-500">{stat.label}</p>
                      <p className="text-lg font-semibold text-gray-900">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

            {syncMisaDictionary.isError && (
              <div className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-sm text-red-700">
                  Đồng bộ danh mục Misa thất bại. Vui lòng thử lại.
                </p>
              </div>
            )}
          </div>

          {/* Đồng bộ khách hàng lên Lark */}
          <PermissionGate resource="customers" action="view">
            <div className="bg-white rounded-lg border p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center bg-sky-100">
                    <Users className="w-6 h-6 text-sky-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">
                      Đồng bộ khách hàng lên Lark
                    </h2>
                    <p className="text-sm text-gray-500 max-w-2xl">
                      Đẩy toàn bộ khách hàng đang hoạt động lên bảng Lark: tên,
                      mã, nợ hiện tại, tổng bán, tổng doanh thu, địa chỉ, khu
                      vực, nhóm khách hàng... Chỉ đồng bộ khách hàng đang hoạt
                      động.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleSyncCustomersToLark}
                  disabled={syncCustomersToLark.isPending || customerSyncRunning}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 bg-sky-600 text-white rounded-lg text-sm font-medium hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                  {syncCustomersToLark.isPending || customerSyncRunning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang đồng bộ...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      Đồng bộ ngay
                    </>
                  )}
                </button>
              </div>

              {!customerSyncRunning &&
                customerSyncStatus?.finishedAt &&
                !customerSyncStatus.error && (
                  <>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {[
                        {
                          label: "Thành công",
                          value: customerSyncStatus.success ?? 0,
                        },
                        {
                          label: "Thất bại",
                          value: customerSyncStatus.failed ?? 0,
                        },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="p-3 bg-gray-50 border rounded-lg text-center">
                          <p className="text-xs text-gray-500">{stat.label}</p>
                          <p className="text-lg font-semibold text-gray-900">
                            {stat.value}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      Lần đồng bộ gần nhất:{" "}
                      {new Date(customerSyncStatus.finishedAt).toLocaleString(
                        "vi-VN",
                      )}
                    </p>
                  </>
                )}

              {(syncCustomersToLark.isError ||
                (!customerSyncRunning && customerSyncStatus?.error)) && (
                <div className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">
                    Đồng bộ khách hàng lên Lark thất bại
                    {customerSyncStatus?.error
                      ? `: ${customerSyncStatus.error}`
                      : ". Vui lòng thử lại."}
                  </p>
                </div>
              )}
            </div>
          </PermissionGate>

          {/* Đồng bộ sản phẩm lên Lark */}
          <PermissionGate resource="products" action="view">
            <div className="bg-white rounded-lg border p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center bg-amber-100">
                    <Package className="w-6 h-6 text-amber-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">
                      Đồng bộ sản phẩm lên Lark
                    </h2>
                    <p className="text-sm text-gray-500 max-w-2xl">
                      Đẩy toàn bộ sản phẩm lên bảng Lark: mã, tên, thương hiệu,
                      đơn vị, nguồn gốc, loại hàng, danh mục, tồn kho & giá vốn
                      (Kho Hà Nội, Kho Sài Gòn, Văn Phòng Hà Nội) và các bảng
                      giá. Quá trình có thể mất vài phút.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleSyncProductsToLark}
                  disabled={syncProductsToLark.isPending}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                  {syncProductsToLark.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang đồng bộ...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      Đồng bộ ngay
                    </>
                  )}
                </button>
              </div>

              {syncProductsToLark.isSuccess && syncProductsToLark.data && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {[
                    {
                      label: "Thành công",
                      value: syncProductsToLark.data.success ?? 0,
                    },
                    {
                      label: "Thất bại",
                      value: syncProductsToLark.data.failed ?? 0,
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-3 bg-gray-50 border rounded-lg text-center">
                      <p className="text-xs text-gray-500">{stat.label}</p>
                      <p className="text-lg font-semibold text-gray-900">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {syncProductsToLark.isError && (
                <div className="mt-4 flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <XCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">
                    Đồng bộ sản phẩm lên Lark thất bại. Vui lòng thử lại.
                  </p>
                </div>
              )}
            </div>
          </PermissionGate>

          {/* Sync Status Table — KiotViet (ĐÃ TẠM ẨN) */}
          {/*
          {syncStatus && Array.isArray(syncStatus) && syncStatus.length > 0 && (
            <div className="bg-white rounded-lg border">
              <div className="p-4 border-b">
                <h3 className="font-semibold">Trạng thái đồng bộ theo loại</h3>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <td className="px-4 py-2 font-medium text-gray-600">
                      Loại dữ liệu
                    </td>
                    <td className="px-4 py-2 font-medium text-gray-600">
                      Trạng thái
                    </td>
                    <td className="px-4 py-2 font-medium text-gray-600">
                      Lần cuối đồng bộ
                    </td>
                    <td className="px-4 py-2 font-medium text-gray-600">
                      Tổng đã đồng bộ
                    </td>
                    <td className="px-4 py-2 font-medium text-gray-600">Lỗi</td>
                  </tr>
                </thead>
                <tbody>
                  {syncStatus.map((item: any) => (
                    <tr
                      key={item.entityType}
                      className="border-b last:border-0">
                      <td className="px-4 py-2 font-medium">
                        {item.entityType}
                      </td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            item.status === "completed"
                              ? "bg-green-100 text-green-700"
                              : item.status === "running"
                                ? "bg-blue-100 text-blue-700"
                                : item.status === "failed"
                                  ? "bg-red-100 text-red-700"
                                  : "bg-gray-100 text-gray-700"
                          }`}>
                          {item.status === "running" && (
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                          )}
                          {item.status}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-gray-500">
                        {item.lastSyncAt
                          ? new Date(item.lastSyncAt).toLocaleString("vi-VN")
                          : "—"}
                      </td>
                      <td className="px-4 py-2 text-gray-500">
                        {item.totalSynced ?? "—"}
                      </td>
                      <td className="px-4 py-2 text-red-500 text-xs max-w-[200px] truncate">
                        {item.error || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          */}
        </div>
      </div>
    </PagePermissionGuard>
  );
}
