"use client";

import { useState } from "react";
import { ShieldOff } from "lucide-react";
import { useReportAccess } from "@/lib/permissions/reportPermissions";
import {
  ReorderSidebar,
  type ReorderView,
} from "@/components/reports/cskh/ReorderSidebar";
import { ReorderListPanel } from "@/components/reports/cskh/ReorderListPanel";
import { ReorderMetricsPanel } from "@/components/reports/cskh/ReorderMetricsPanel";
import type { ReorderFilter } from "@/lib/api/customerReorder";

export default function ReorderReportPage() {
  const { has, groupAllowed } = useReportAccess();
  const all = has("reports:cskh_reorder_all");
  const [view, setView] = useState<ReorderView>("list");
  const [status, setStatus] = useState<ReorderFilter>("due");
  const [salePicId, setSalePicId] = useState<number | undefined>();
  const [branchId, setBranchId] = useState<number | undefined>();

  if (!groupAllowed("cskh")) {
    return (
      <div className="flex-1 grid place-items-center p-8 text-center">
        <div>
          <ShieldOff className="w-10 h-10 mx-auto mb-3 text-red-400" />
          <p className="text-gray-600">Bạn chưa có quyền xem báo cáo này.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 min-w-0 overflow-hidden">
      <ReorderSidebar
        all={all}
        view={all ? view : "list"}
        onViewChange={setView}
        status={status}
        onStatusChange={setStatus}
        salePicId={salePicId}
        onSalePicChange={setSalePicId}
        branchId={branchId}
        onBranchChange={setBranchId}
      />
      {all && view === "metrics" ? (
        <ReorderMetricsPanel salePicId={salePicId} />
      ) : (
        <ReorderListPanel
          status={status}
          salePicId={salePicId}
          onSalePicChange={setSalePicId}
          branchId={branchId}
          all={all}
        />
      )}
    </div>
  );
}
