"use client";

import { useMemo, useState } from "react";
import { ShieldOff } from "lucide-react";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import { useKhoVanBranches, useKhoVanData, type KhoVanView } from "@/lib/hooks/useKhoVan";
import type {
  DeliveryModeFilter,
  IssueType,
  KhoVanCompliance,
  KhoVanDelivery,
  KhoVanLoading,
  KhoVanOverview,
  KhoVanPacking,
  KhoVanQuery,
  SlipKind,
} from "@/lib/api/khoVan";
import { KhoVanSidebar, presetRange, type RangePreset } from "@/components/reports/kho-van/KhoVanSidebar";
import { OverviewPanel } from "@/components/reports/kho-van/OverviewPanel";
import { PackingPanel } from "@/components/reports/kho-van/PackingPanel";
import { LoadingPanel } from "@/components/reports/kho-van/LoadingPanel";
import { DeliveryPanel } from "@/components/reports/kho-van/DeliveryPanel";
import { CompliancePanel } from "@/components/reports/kho-van/CompliancePanel";
import { IssueDrawer } from "@/components/reports/kho-van/IssueDrawer";
import { MODE_LABEL, PanelState, fmtDay } from "@/components/reports/kho-van/ui";

/** Trang có lọc thời gian tạo phiếu → loại phiếu + tên hiển thị. */
const VIEW_SLIP: Partial<Record<KhoVanView, { kind: SlipKind; label: string }>> = {
  packing: { kind: "dong", label: "Phiếu đóng hàng" },
  loading: { kind: "loading", label: "Phiếu loading" },
  delivery: { kind: "delivery", label: "Phiếu giao hàng" },
};

const fmtRange = (r: { from: string; to: string }) =>
  r.from === r.to
    ? `${fmtDay(r.from)}/${r.from.slice(0, 4)}`
    : `${fmtDay(r.from)}/${r.from.slice(0, 4)} – ${fmtDay(r.to)}/${r.to.slice(0, 4)}`;

const TITLE: Record<KhoVanView, string> = {
  overview: "Tổng quan",
  packing: "Đóng hàng",
  loading: "Loading",
  delivery: "Giao hàng",
  compliance: "Tuân thủ quy trình",
};

export default function KhoVanReportPage() {
  const { groupAllowed } = useReportAccess();
  const [view, setView] = useState<KhoVanView>("overview");
  const [preset, setPreset] = useState<RangePreset>("30d");
  const [range, setRange] = useState(() => presetRange("30d"));
  const [branchId, setBranchId] = useState<number | undefined>();
  const [mode, setMode] = useState<DeliveryModeFilter | undefined>();
  const [issue, setIssue] = useState<IssueType | null>(null);
  // Thời gian tạo phiếu (Đóng hàng / Loading / Giao hàng): mặc định Hôm nay; "all" = không lọc
  const [slipPreset, setSlipPreset] = useState<RangePreset>("today");
  const [slipRange, setSlipRange] = useState(() => presetRange("today"));
  const slip = VIEW_SLIP[view];
  const { data: branches } = useKhoVanBranches();

  const slipOn = !!slip && slipPreset !== "all";
  const query = useMemo<KhoVanQuery>(
    () => ({
      from: range.from,
      to: range.to,
      branchId,
      mode,
      ...(slipOn ? { slipFrom: slipRange.from, slipTo: slipRange.to } : {}),
    }),
    [range, branchId, mode, slipOn, slipRange],
  );

  if (!groupAllowed("kho-van")) {
    return (
      <div className="flex-1 grid place-items-center p-8 text-center">
        <div>
          <ShieldOff className="w-10 h-10 mx-auto mb-3 text-red-400" />
          <p className="text-gray-600">Bạn chưa có quyền xem báo cáo này.</p>
        </div>
      </div>
    );
  }

  const branchName = branchId ? branches?.find((b) => b.id === branchId)?.name : undefined;
  const subtitle = [
    `Hoá đơn tạo ${fmtRange(range)}`,
    slipOn && slip ? `${slip.label} lập ${fmtRange(slipRange)}` : null,
    branchName ?? (branches && branches.length === 1 ? branches[0].name : "Tất cả chi nhánh được xem"),
    mode ? MODE_LABEL[mode] : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-1 min-w-0 overflow-hidden">
      <KhoVanSidebar
        view={view}
        onViewChange={setView}
        preset={preset}
        onPresetChange={(p) => {
          setPreset(p);
          if (p !== "custom") setRange(presetRange(p));
        }}
        from={range.from}
        to={range.to}
        onRangeChange={(from, to) => setRange({ from, to })}
        branchId={branchId}
        onBranchChange={setBranchId}
        mode={mode}
        onModeChange={setMode}
        slipPreset={slipPreset}
        onSlipPresetChange={(p) => {
          setSlipPreset(p);
          if (p !== "custom" && p !== "all") setSlipRange(presetRange(p));
        }}
        slipFrom={slipRange.from}
        slipTo={slipRange.to}
        onSlipRangeChange={(from, to) => setSlipRange({ from, to })}
      />
      <div className="flex-1 min-w-0 my-4 mr-4 flex flex-col rounded-xl border bg-white shadow-xl overflow-hidden">
        <div className="border-b px-4 py-2.5">
          <h1 className="text-base font-semibold text-gray-800">Kho vận · {TITLE[view]}</h1>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <div className="relative flex-1 overflow-auto bg-gray-50 p-4">
          <ViewBody
            key={view}
            view={view}
            query={query}
            slipLabel={slipOn && slip ? `${slip.label.toLowerCase()} lập ${fmtRange(slipRange)}` : null}
            onOpenIssue={setIssue}
            onView={setView}
          />
        </div>
      </div>
      <IssueDrawer
        key={issue ?? "none"}
        type={issue}
        query={slipOn && slip ? { ...query, slipKind: slip.kind } : query}
        onClose={() => setIssue(null)}
      />
    </div>
  );
}

/** Mỗi trang 1 truy vấn riêng; đổi trang thì dựng lại (không giữ số liệu trang trước). */
function ViewBody({
  view,
  query,
  slipLabel,
  onOpenIssue,
  onView,
}: {
  view: KhoVanView;
  query: KhoVanQuery;
  /** Đang lọc thời gian tạo phiếu (vd "phiếu đóng hàng lập 09/12/2026"), null = không. */
  slipLabel: string | null;
  onOpenIssue: (t: IssueType) => void;
  onView: (v: KhoVanView) => void;
}) {
  const { data, isLoading, error } = useKhoVanData(view, query);
  if (error || isLoading || !data) return <PanelState loading={isLoading} error={error} />;
  if (!data.flow.total && view !== "delivery" && view !== "loading") return <PanelState empty />;
  switch (view) {
    case "overview":
      return <OverviewPanel data={data as KhoVanOverview} onOpenIssue={onOpenIssue} onView={onView} />;
    case "packing":
      return <PackingPanel data={data as KhoVanPacking} slipLabel={slipLabel} onOpenIssue={onOpenIssue} />;
    case "loading":
      return <LoadingPanel data={data as KhoVanLoading} slipLabel={slipLabel} onOpenIssue={onOpenIssue} />;
    case "delivery":
      return <DeliveryPanel data={data as KhoVanDelivery} slipLabel={slipLabel} onOpenIssue={onOpenIssue} />;
    case "compliance":
      return <CompliancePanel data={data as KhoVanCompliance} onOpenIssue={onOpenIssue} />;
  }
}
