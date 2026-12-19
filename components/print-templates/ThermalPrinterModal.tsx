"use client";

import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Bluetooth, X } from "lucide-react";
import { toast } from "sonner";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { THERMAL_UNCONFIRMED, printThermalTest } from "@/lib/utils/print";
import {
  type ThermalPaper,
  connectThermalPrinter,
  disconnectThermalPrinter,
  getThermalPrinter,
  setThermalPaper,
  subscribeThermalPrinter,
  thermalSupported,
} from "@/lib/utils/thermal-printer";

const PAPERS: ThermalPaper[] = [58, 80];

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * Chọn máy in nhiệt Bluetooth cho trình duyệt này (mở từ menu tài khoản).
 * Đã chọn thì phiếu dùng mẫu giấy cuộn in thẳng ra máy đó, không mở hộp thoại in.
 */
export function ThermalPrinterModal({ onClose }: { onClose: () => void }) {
  const supported = thermalSupported();
  const savedPaper = useSyncExternalStore(
    subscribeThermalPrinter,
    () => getThermalPrinter()?.paper ?? null,
    () => null
  );
  const [paper, setPaper] = useState<ThermalPaper>(savedPaper ?? 58);
  const [busy, setBusy] = useState<"connect" | "test" | null>(null);
  const connected = savedPaper !== null;

  const choosePaper = (value: ThermalPaper) => {
    setPaper(value);
    if (connected) setThermalPaper(value);
  };

  const connect = async () => {
    setBusy("connect");
    try {
      if (await connectThermalPrinter(paper)) toast.success("Đã kết nối máy in Bluetooth");
    } catch (error) {
      toast.error(`Không kết nối được máy in: ${errorMessage(error)}`);
    } finally {
      setBusy(null);
    }
  };

  const testPrint = async () => {
    setBusy("test");
    try {
      const { confirmed } = await printThermalTest({ paper });
      if (confirmed) toast.success("Đã gửi phiếu in thử");
      else toast.warning(THERMAL_UNCONFIRMED, { duration: 10_000 });
    } catch (error) {
      toast.error(`Không in được: ${errorMessage(error)}`);
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    await disconnectThermalPrinter();
    toast.success("Đã ngắt máy in Bluetooth, phiếu in lại qua hộp thoại in");
  };

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-lg w-full max-w-md max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Bluetooth className="w-5 h-5 text-brand" />
            Máy in Bluetooth
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {!supported ? (
            <p className="text-sm text-gray-600">
              Trình duyệt này chưa in thẳng ra máy in Bluetooth được. Hãy mở POS
              bằng Chrome hoặc Edge trên máy tính.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  Trạng thái
                </span>
                {connected ? (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
                    Đã kết nối
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                    Chưa kết nối
                  </span>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Khổ giấy của máy in
                </label>
                <div className="flex gap-2">
                  {PAPERS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => choosePaper(value)}
                      className={`px-3 py-1.5 rounded-lg border text-sm ${
                        paper === value
                          ? "border-brand bg-brand-soft text-brand font-medium"
                          : "border-gray-300 text-gray-600 hover:bg-gray-50"
                      }`}>
                      Giấy {value} mm
                    </button>
                  ))}
                </div>
              </div>

              <ol className="list-decimal pl-5 space-y-1.5 text-sm text-gray-600">
                <li>
                  Ghép đôi máy in trong cài đặt Bluetooth của máy tính. Máy in
                  không được đang nối với điện thoại.
                </li>
                <li>
                  Bấm <span className="font-medium">Kết nối máy in</span>, chọn
                  tên máy in (vd dPosDM01) rồi bấm Kết nối.
                </li>
                <li>
                  Phiếu dùng mẫu giấy cuộn (K58, K80…) sẽ in thẳng ra máy này,
                  không mở hộp thoại in. In ngay sau khi lên đơn cũng dùng mẫu
                  giấy cuộn nếu loại phiếu đó có.
                </li>
              </ol>
              <p className="text-xs text-gray-400">
                Chỉ áp dụng trên trình duyệt này.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          {supported && connected ? (
            <>
              <button
                type="button"
                onClick={disconnect}
                disabled={busy !== null}
                className="mr-auto px-3 py-1.5 text-sm font-medium text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-40">
                Ngắt kết nối
              </button>
              <LoadingButton
                loading={busy === "connect"}
                disabled={busy !== null}
                onClick={connect}
                className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 text-gray-600">
                Đổi máy in
              </LoadingButton>
              <LoadingButton
                loading={busy === "test"}
                disabled={busy !== null}
                onClick={testPrint}
                className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5">
                In thử
              </LoadingButton>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600">
                Đóng
              </button>
              {supported && (
                <LoadingButton
                  loading={busy === "connect"}
                  onClick={connect}
                  className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium flex items-center gap-1.5">
                  Kết nối máy in
                </LoadingButton>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
