"use client";

import { useEffect } from "react";
import { AlertTriangle, Truck } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  carrierLine,
  carriersInBranch,
  defaultDeliveryChoice,
  useCustomerCarriers,
  type DeliveryChoice,
} from "@/lib/carriers/deliveryChoice";
import { branchRegion, outsideBranchArea, type DeliveryArea } from "@/lib/carriers/deliveryArea";
import { useBranches } from "@/lib/hooks/useBranches";

/**
 * Ô "Giao hàng" của đơn hàng / hoá đơn / phiếu ký gửi: giao tới chành (chỉ chành của khách cùng chi nhánh với chứng từ) hoặc
 * giao trực tiếp. Chọn / đổi khách hoặc đổi chi nhánh → tự tính mặc định: 0 chành → giao trực tiếp; có chành →
 * chành ★ (★ khác chi nhánh → chành cùng chi nhánh đầu tiên). Chứng từ cũ (chưa có lựa chọn) không tự điền.
 * Địa chỉ nhận hàng ngoài Hà Nội (chi nhánh Hà Nội) / TP.HCM cũ (chi nhánh Sài Gòn) mà khách chưa gắn chành nào
 * của chi nhánh → cảnh báo.
 */
export function DeliveryCarrierSelect({
  customerId,
  branchId,
  value,
  onChange,
  area,
}: {
  customerId: number | null;
  branchId: number | null | undefined;
  value: DeliveryChoice | undefined;
  onChange: (v: DeliveryChoice) => void;
  /** Tỉnh / toạ độ địa chỉ nhận hàng — để cảnh báo khách ngoài khu vực kho chưa gắn chành */
  area?: DeliveryArea | null;
}) {
  const q = useCustomerCarriers(customerId);
  const links = q.data;
  const same = links ? carriersInBranch(links, branchId) : [];
  const { data: branches } = useBranches();
  const branch = branches?.find((b) => b.id === branchId);
  const region = branchRegion(branch);

  useEffect(() => {
    if (!customerId || !links) return;
    // Chưa có lựa chọn / lựa chọn của khách khác → mặc định theo khách đang chọn
    if (!value || value.forCustomerId !== customerId) {
      onChange(defaultDeliveryChoice(links, branchId, customerId));
      return;
    }
    // Đổi chi nhánh: chành đang chọn vẫn gắn với khách nhưng khác chi nhánh → tính lại mặc định
    if (value.mode === "carrier") {
      const linked = links.find((l) => l.id === value.carrierId);
      if (linked && branchId != null && linked.branchId !== branchId)
        onChange(defaultDeliveryChoice(links, branchId, customerId));
    }
    // onChange đổi mỗi lần render của trang cha — chỉ chạy lại khi dữ liệu đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId, branchId, links, value?.forCustomerId, value?.mode, value?.carrierId]);

  if (!customerId) return null;

  // Chành đang chọn không còn gắn với khách (sửa chứng từ cũ) → vẫn hiện để giữ nguyên
  const current = value?.mode === "carrier" ? value.carrierId : null;
  const unlinked =
    current != null && links && !links.some((l) => l.id === current)
      ? (value?.carrier ?? { id: current, name: `Chành #${current}`, yard: null, pickupAddress: null })
      : null;
  const selectValue = value?.mode === "carrier" ? `c:${value.carrierId}` : value?.mode === "direct" ? "direct" : "";
  const noCarrierOutside = !!links && !same.length && !unlinked && outsideBranchArea(region, area);
  const province = area?.cityName || area?.newCityName;

  const pick = (v: string) => {
    if (v === "direct") return onChange({ mode: "direct", carrierId: null, carrier: null, forCustomerId: customerId });
    const id = Number(v.slice(2));
    const c = same.find((l) => l.id === id) ?? (unlinked?.id === id ? value?.carrier : null);
    onChange({ mode: "carrier", carrierId: id, carrier: c ?? null, forCustomerId: customerId });
  };

  return (
    <div className="border rounded-xl shadow-sm p-2 lg:p-3">
      <div className="flex items-center gap-1.5 text-sm lg:text-[15px]">
        <Truck className="w-[14px] h-[14px] lg:w-[16px] lg:h-[16px] text-brand flex-shrink-0" />
        <span className="flex-shrink-0 font-medium">Giao hàng</span>
        {q.isLoading ? (
          <span className="text-gray-400">Đang tải chành…</span>
        ) : q.error ? (
          <span className="text-red-600">Không tải được chành của khách</span>
        ) : !same.length && !unlinked && value?.mode !== null ? (
          <span className="min-w-0 flex-1 truncate text-gray-700">Giao trực tiếp</span>
        ) : (
          <div className="min-w-0 flex-1">
            <SearchableSelect
              size="sm"
              value={selectValue}
              onChange={(v) => v && pick(v)}
              placeholder="Chưa chọn (chứng từ cũ)"
              searchPlaceholder="Tìm chành…"
              options={[
                ...same.map((c) => ({
                  value: `c:${c.id}`,
                  label: `${c.isDefault ? "★ " : ""}Chành: ${carrierLine(c)}`,
                })),
                ...(unlinked
                  ? [
                      {
                        value: `c:${unlinked.id}`,
                        label: `Chành: ${carrierLine(unlinked)} (không còn gắn với khách)`,
                      },
                    ]
                  : []),
                { value: "direct", label: "Giao trực tiếp tới địa chỉ nhận hàng" },
              ]}
            />
          </div>
        )}
      </div>
      {noCarrierOutside && (
        <div
          role="alert"
          className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-xs lg:text-sm text-amber-800"
        >
          <AlertTriangle className="w-[14px] h-[14px] lg:w-4 lg:h-4 mt-0.5 flex-shrink-0 text-amber-600" />
          <span>
            Địa chỉ nhận hàng{province ? ` ở ${province}` : ""} nằm ngoài {region === "HN" ? "Hà Nội" : "TP.HCM cũ"} nhưng
            khách chưa gắn chành nào của {branch?.name ?? "chi nhánh này"}. Gắn chành trong hồ sơ khách hàng nếu cần giao
            qua chành.
          </span>
        </div>
      )}
    </div>
  );
}
