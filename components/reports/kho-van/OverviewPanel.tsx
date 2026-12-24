"use client";

import { ChevronRight } from "lucide-react";
import type { IssueType, KhoVanOverview } from "@/lib/api/khoVan";
import type { KhoVanView } from "@/lib/hooks/useKhoVan";
import { Money } from "@/components/reports/Money";
import {
  Card,
  Grid,
  HBars,
  Kpi,
  KpiGrid,
  MiniTable,
  Note,
  Toned,
  fmtDay,
  fmtDuration,
  fmtInt,
  fmtMoney,
  fmtPct,
  toneOf,
} from "./ui";

type Issue = {
  count: number;
  label: string;
  sub: string;
  level: "bad" | "warn" | "info";
  open: IssueType | KhoVanView;
};

const LEVEL_CLS = {
  bad: "bg-red-50 text-red-700",
  warn: "bg-amber-50 text-amber-800",
  info: "bg-cyan-bg text-brand-deep",
};

/** Chuỗi ghi chú cách tính thời gian (user chốt: hoá đơn sửa tính từ hoá đơn gốc). */
export const TIME_NOTE = (
  <>
    Thời gian tính từ lúc <b>tạo hoá đơn</b>. Hoá đơn sửa (HDxxx.01, .02…) tính từ lúc tạo <b>hoá đơn gốc HDxxx</b>{" "}
    (đã huỷ).
  </>
);

export function OverviewPanel({
  data,
  onOpenIssue,
  onView,
}: {
  data: KhoVanOverview;
  onOpenIssue: (t: IssueType) => void;
  onView: (v: KhoVanView) => void;
}) {
  const { flow, trips, costs, loadings, thresholds } = data;
  const steps = [
    { label: "Hoá đơn", count: flow.total, sub: "xuất kho trong kỳ", gap: null as string | null, view: "compliance" as KhoVanView },
    {
      label: "Phiếu đóng hàng",
      count: flow.withDong,
      sub: `${fmtPct(flow.withDong, flow.total)} · phụ kho kiểm`,
      gap: fmtDuration(flow.minutes.invoiceToDong),
      view: "packing" as KhoVanView,
    },
    {
      label: "Phiếu loading",
      count: flow.withLoading,
      sub: `${fmtPct(flow.withLoading, flow.total)} · ${fmtInt(loadings.slips)} chuyến`,
      gap: fmtDuration(flow.minutes.dongToLoading),
      view: "loading" as KhoVanView,
    },
    {
      label: "Phiếu giao hàng",
      count: flow.withDelivery,
      sub: `${fmtPct(flow.withDelivery, flow.total)} · giao thành công`,
      gap: fmtDuration(flow.minutes.loadingToDelivery),
      view: "delivery" as KhoVanView,
    },
  ];

  const issues: Issue[] = (
    [
      {
        count: flow.onTruck,
        label: `Đã lên xe, quá ${thresholds.onTruckHours} giờ chưa có phiếu giao`,
        sub: "Có thể giao không thành công / hàng quay về",
        level: "bad",
        open: "on_truck",
      },
      {
        count: data.packageMismatch.mismatch,
        label: "Số kiện loading khác phiếu giao",
        sub: `${fmtInt(data.packageMismatch.mismatch)} / ${fmtInt(data.packageMismatch.compared)} hoá đơn có số kiện từng chứng từ`,
        level: "bad",
        open: "package_mismatch",
      },
      {
        count: trips.events.delay30,
        label: `Đến điểm trễ ≥ ${thresholds.lateMinutes} phút`,
        sub: `Lượt cảnh báo GPS · ${fmtInt(trips.events.delay20)} lượt trễ 20′, ${fmtInt(trips.events.delay10)} lượt trễ 10′`,
        level: "warn",
        open: "delivery",
      },
      { count: trips.events.offRoute, label: "Chạy sai tuyến", sub: "Lượt cảnh báo GPS", level: "warn", open: "delivery" },
      {
        count: flow.directNoLoading,
        label: "Giao tận nơi nhưng không có loading",
        sub: `${fmtInt(flow.directNoLoading)} / ${fmtInt(flow.direct)} hoá đơn ghi kênh giao tận nơi`,
        level: "warn",
        open: "direct_no_loading",
      },
      {
        count: flow.loadingBeforeDong,
        label: "Loading lập trước phiếu đóng",
        sub: `${fmtPct(flow.loadingBeforeDong, flow.dongAndLoading)} hoá đơn có cả 2 phiếu`,
        level: "info",
        open: "loading_before_dong",
      },
      {
        count: flow.amended,
        label: "Hoá đơn sửa (HDxxx.01)",
        sub: `${fmtPct(flow.amended, flow.total)} — thời gian tính từ hoá đơn gốc đã huỷ`,
        level: "info",
        open: "amended",
      },
    ] satisfies Issue[]
  ).filter((i) => i.count > 0);

  const maxDay = Math.max(1, ...data.daily.map((d) => Math.max(d.invoices, d.dong, d.loading, d.delivery)));
  const series = [
    { key: "invoices", label: "Hoá đơn", cls: "bg-gray-300" },
    { key: "dong", label: "Phiếu đóng", cls: "bg-brand-dark" },
    { key: "loading", label: "Loading", cls: "bg-brand-mid" },
    { key: "delivery", label: "Phiếu giao", cls: "bg-brand" },
  ] as const;
  const fees = [
    { label: "Phí gửi bến", v: costs.feeGuiBen },
    { label: "Phí Grab", v: costs.feeGrab },
    { label: "Cước gửi hàng", v: costs.cuocGuiHang },
    { label: "Cước nhận hàng", v: costs.cuocNhanHang },
  ];

  return (
    <div className="space-y-4">
      <KpiGrid>
        <Kpi label="Hoá đơn xuất kho" value={fmtInt(flow.total)} note={`${fmtInt(flow.amended)} hoá đơn sửa`} />
        <Kpi
          label="Được kiểm đếm (có phiếu đóng)"
          value={fmtPct(flow.withDong, flow.total)}
          note={`${fmtInt(flow.withDong)} hoá đơn`}
          tone={toneOf(flow.withDong, flow.total, 0.8, 0.3)}
        />
        <Kpi label="Lên xe (có loading)" value={fmtPct(flow.withLoading, flow.total)} note={`${fmtInt(flow.withLoading)} hoá đơn`} />
        <Kpi
          label="Giao thành công (phiếu giao)"
          value={fmtPct(flow.withDelivery, flow.total)}
          note={`${fmtInt(flow.withDelivery)} hoá đơn`}
          tone={toneOf(flow.withDelivery, flow.total, 0.97, 0.9)}
        />
        <Kpi
          label="Hoá đơn → phiếu giao (trung vị)"
          value={fmtDuration(flow.minutes.invoiceToDelivery)}
          note={`Giao trong ngày ${fmtPct(flow.sameDay.ok, flow.sameDay.base)} (HĐ trước ${thresholds.sameDayCutoffHour}:00)`}
        />
        <Kpi
          label={`Đến điểm đúng giờ (±${thresholds.onTimeToleranceMinutes}′)`}
          value={fmtPct(trips.onTime, trips.timed)}
          note={`${fmtInt(trips.onTime)} / ${fmtInt(trips.timed)} điểm có GPS`}
          tone={toneOf(trips.onTime, trips.timed, 0.85, 0.6)}
        />
      </KpiGrid>

      <Card title="Hoá đơn qua từng bước" sub="Số hoá đơn có từng loại phiếu và thời gian giữa 2 phiếu (trung vị). Bấm một bước để xem chi tiết.">
        <ol className="flex flex-wrap items-stretch gap-2">
          {steps.map((s) => (
            <li key={s.label} className="flex flex-1 basis-40 items-center gap-2">
              {s.gap && (
                <span className="shrink-0 text-center text-[11px] leading-tight text-gray-500">
                  <span className="block font-semibold text-brand-deep">{s.gap}</span>→
                </span>
              )}
              <button
                type="button"
                onClick={() => onView(s.view)}
                className="flex-1 rounded-xl border border-cyan-pale bg-white px-3 py-2.5 text-left hover:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                <span className="block text-xs text-gray-600">{s.label}</span>
                <span className="mt-0.5 block text-xl font-bold tabular-nums text-brand-dark">{fmtInt(s.count)}</span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-gray-100">
                  <span
                    className="block h-1.5 rounded-full bg-brand"
                    style={{ width: `${flow.total ? (s.count / flow.total) * 100 : 0}%` }}
                  />
                </span>
                <span className="mt-1 block text-xs text-gray-600">{s.sub}</span>
              </button>
            </li>
          ))}
        </ol>
        <Note>{TIME_NOTE}</Note>
      </Card>

      <Grid>
        <Card title={`Theo ngày (${data.daily.length} ngày)`}>
          <div className="mb-2 flex flex-wrap gap-3 text-xs text-gray-600">
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1">
                <span aria-hidden className={`h-2.5 w-2.5 rounded-sm ${s.cls}`} />
                {s.label}
              </span>
            ))}
          </div>
          <div className="overflow-x-auto">
            <div style={{ minWidth: `${data.daily.length * 22}px` }}>
              <div
                role="img"
                aria-label="Số hoá đơn, phiếu đóng, loading, phiếu giao theo ngày"
                className="flex h-44 items-end gap-1 border-b border-gray-200">
                {data.daily.map((d) => (
                  <div
                    key={d.day}
                    title={`${fmtDay(d.day)}: ${d.invoices} HĐ · ${d.dong} đóng · ${d.loading} loading · ${d.delivery} giao`}
                    className="flex h-full flex-1 items-end justify-center gap-px">
                    {series.map((s) => (
                      <span key={s.key} className={`w-1/5 rounded-t-sm ${s.cls}`} style={{ height: `${(d[s.key] / maxDay) * 100}%` }} />
                    ))}
                  </div>
                ))}
              </div>
              <div className="mt-1 flex gap-1">
                {data.daily.map((d, i) => (
                  <span key={d.day} className="flex-1 text-center text-[10px] text-gray-500">
                    {data.daily.length <= 16 || i % Math.ceil(data.daily.length / 15) === 0 ? fmtDay(d.day) : ""}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card title="Cần xử lý">
          {issues.length ? (
            <ul className="divide-y divide-gray-100">
              {issues.map((i) => (
                <li key={i.label}>
                  <button
                    type="button"
                    onClick={() =>
                      ["overview", "packing", "loading", "delivery", "compliance"].includes(i.open)
                        ? onView(i.open as KhoVanView)
                        : onOpenIssue(i.open as IssueType)
                    }
                    className="flex w-full items-center gap-3 py-2 text-left hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                    <span className={`min-w-14 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums ${LEVEL_CLS[i.level]}`}>
                      {fmtInt(i.count)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-gray-800">{i.label}</span>
                      <span className="block text-xs text-gray-500">{i.sub}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-gray-500">Không có việc cần xử lý.</p>
          )}
        </Card>
      </Grid>

      <Grid min={280}>
        <Card title="Đóng hàng" sub="Phụ kho lập · kiểm đủ hàng theo hoá đơn" action={<ViewLink onClick={() => onView("packing")} />}>
          <Facts
            items={[
              ["Hoá đơn được kiểm", `${fmtInt(flow.withDong)} · ${fmtPct(flow.withDong, flow.total)}`],
              ["Hoá đơn → phiếu đóng", fmtDuration(flow.minutes.invoiceToDong)],
              ["Phiếu đóng → loading", fmtDuration(flow.minutes.dongToLoading)],
              ["Kết quả kiểm", "Chưa có dữ liệu"],
            ]}
          />
        </Card>
        <Card title="Loading" sub="Lái xe / phụ xe lập · 1 phiếu = 1 chuyến" action={<ViewLink onClick={() => onView("loading")} />}>
          <Facts
            items={[
              ["Chuyến (phiếu loading)", fmtInt(loadings.slips)],
              ["Xe chạy", fmtInt(loadings.vehicles)],
              ["Hoá đơn / chuyến", loadings.avgInvoices?.toLocaleString("vi-VN") ?? "—"],
              ["Kiện / chuyến", loadings.avgPackages?.toLocaleString("vi-VN") ?? "—"],
            ]}
          />
        </Card>
        <Card title="Giao hàng" sub="Lái xe / phụ xe lập khi giao thành công" action={<ViewLink onClick={() => onView("delivery")} />}>
          <Facts
            items={[
              ["Loading → phiếu giao", fmtDuration(flow.minutes.loadingToDelivery)],
              ["Xuất bến đúng giờ", fmtPct(trips.departOnTime, trips.departed)],
              ["Điểm đã đến", fmtPct(trips.arrived, trips.stops)],
              ["Chuyến hoàn thành", fmtPct(trips.done, trips.trips)],
            ]}
          />
        </Card>
      </Grid>

      <Grid>
        <Card title="Theo chi nhánh">
          <MiniTable
            caption="Hoá đơn có từng loại phiếu theo chi nhánh"
            head={["Chi nhánh", "Hoá đơn", "Phiếu đóng", "Loading", "Phiếu giao"]}
            rows={data.branches.map((b) => [
              b.name,
              fmtInt(b.total),
              <Toned key="d" tone={toneOf(b.withDong, b.total, 0.8, 0.1)}>
                {fmtInt(b.withDong)} · {fmtPct(b.withDong, b.total)}
              </Toned>,
              `${fmtInt(b.withLoading)} · ${fmtPct(b.withLoading, b.total)}`,
              `${fmtInt(b.withDelivery)} · ${fmtPct(b.withDelivery, b.total)}`,
            ])}
          />
        </Card>
        <Card title="Chi phí & tiền thu trên phiếu giao" sub={`${fmtInt(costs.slips)} phiếu giao · ${fmtPct(costs.withImages, costs.slips)} có ảnh`}>
          <HBars rows={fees.map((f) => ({ label: f.label, n: f.v, value: <Money v={f.v} fmt={fmtMoney} locale="vi-VN" /> }))} />
          <div className="mt-3 flex justify-between border-t border-gray-100 pt-3 text-sm">
            <span className="text-gray-700">Tiền mặt thu khi giao ({fmtInt(costs.cashSlips)} phiếu)</span>
            <span className="text-right font-semibold tabular-nums text-brand-dark">
              <Money v={costs.cash} fmt={fmtMoney} locale="vi-VN" />
            </span>
          </div>
        </Card>
      </Grid>
    </div>
  );
}

function ViewLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-xs font-medium text-brand hover:underline">
      Chi tiết →
    </button>
  );
}

export function Facts({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-gray-600">{k}</dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-brand-dark">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
