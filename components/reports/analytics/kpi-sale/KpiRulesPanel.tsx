"use client";

import { useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import { NumericInput } from "@/components/ui/NumericInput";
import { CodeLink } from "@/components/shared/CodeLink";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";
import type {
  KpiRule,
  KpiRuleCheck,
  KpiRuleOptions,
  KpiUnit,
} from "@/lib/api/analytics-kpi-sale";
import {
  useKpiRuleCheck,
  useKpiRuleMutations,
  useKpiRuleOptions,
  useKpiUnits,
  useKpiUnitTargets,
} from "@/lib/hooks/useAnalyticsKpiSale";
import { formatNumber } from "@/lib/utils";
import { KpiRuleModal, KpiTargetsModal, KpiUnitModal } from "./KpiRuleModals";
import { ruleParts } from "./kpiRuleText";

// Cấu hình › KPI Sale › Quy tắc tính KPI: các dòng KPI theo thứ tự ưu tiên, mỗi dòng có
// KPI theo tháng và nhiều điều kiện nối bằng HOẶC (kèm số hoá đơn của tháng đang chọn),
// và khung kiểm tra hoá đơn trùng / không ai nhận.

const iconBtn =
  "p-1.5 rounded-md hover:bg-gray-100 text-gray-500 disabled:opacity-40";
const addBtn =
  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-[13px] hover:bg-brand-dark";

export function NotReady() {
  return (
    <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 text-[13px] text-amber-700">
      Chưa có bảng quy tắc tính KPI trong cơ sở dữ liệu.
    </div>
  );
}

/** Các tháng từ khi áp dụng quy tắc tới hết năm nay (nhập KPI trước được), mới nhất trước. */
function monthOptions(rulesFrom: string) {
  const now = new Date();
  const out: { value: string; label: string }[] = [];
  let [y, m] = rulesFrom.split("-").map(Number);
  const end = now.getFullYear() * 100 + 12;
  while (y * 100 + m <= end) {
    out.unshift({ value: `${y}-${m}`, label: `Tháng ${m}/${y}` });
    if (m === 12) [y, m] = [y + 1, 1];
    else m++;
  }
  return out;
}

export function KpiRulesPanel() {
  const { data, isLoading, error } = useKpiUnits();
  if (error)
    return (
      <p className="text-[13px] text-red-600">
        Không tải được quy tắc: {error.message}
      </p>
    );
  if (isLoading || !data)
    return <p className="p-4 text-center text-gray-400">Đang tải...</p>;
  if (!data.ready) return <NotReady />;
  return <Rules units={data.units} rulesFrom={data.rulesFrom} />;
}

function Rules({ units, rulesFrom }: { units: KpiUnit[]; rulesFrom: string }) {
  const { data: options } = useKpiRuleOptions();
  const { reorderUnits } = useKpiRuleMutations();
  const [unitModal, setUnitModal] = useState<KpiUnit | "new" | null>(null);
  const [targetUnit, setTargetUnit] = useState<KpiUnit | null>(null);
  const [ruleModal, setRuleModal] = useState<{
    unit: KpiUnit;
    rule?: KpiRule;
  } | null>(null);
  const now = new Date();
  const [ym, setYm] = useState(`${now.getFullYear()}-${now.getMonth() + 1}`);
  const [year, month] = ym.split("-").map(Number);
  const check = useKpiRuleCheck(year, month, units.length > 0);
  const { data: targets } = useKpiUnitTargets(year);
  // Dữ liệu cũ còn giữ lúc đổi tháng không được hiện nhầm cho tháng mới.
  const counted =
    check.data?.year === year && check.data.month === month
      ? check.data
      : undefined;
  const kpiOf = (id: number) =>
    targets?.find(
      (t) => t.unitId === id && t.month === month && t.productGroup === null,
    )?.kpiValue;
  const total = units
    .filter((u) => u.isActive)
    .reduce((s, u) => s + (kpiOf(u.id) ?? 0), 0);

  const move = (i: number, step: -1 | 1) => {
    const ids = units.map((u) => u.id);
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    reorderUnits.mutate(ids);
  };
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <AnalyticsSelect
            options={monthOptions(rulesFrom)}
            value={ym}
            onChange={setYm}
            className="w-40"
          />
          <p className="flex-1 min-w-[220px] text-[13px] text-gray-600">
            {units.length ? (
              <>
                KPI phòng tháng {month}/{year}: <b>{formatNumber(total)}</b>
              </>
            ) : (
              "Chưa khai dòng KPI nào — chưa hoá đơn nào được tính KPI."
            )}
          </p>
          <button
            type="button"
            className={addBtn}
            onClick={() => setUnitModal("new")}>
            <Plus className="w-4 h-4" /> Thêm dòng KPI
          </button>
        </div>
        {units.map((u, i) => (
          <UnitCard
            key={u.id}
            unit={u}
            index={i}
            last={i === units.length - 1}
            moving={reorderUnits.isPending}
            options={options}
            year={year}
            month={month}
            kpi={targets ? (kpiOf(u.id) ?? 0) : undefined}
            count={counted?.units.find((c) => c.unitId === u.id)}
            onMove={(step) => move(i, step)}
            onEdit={() => setUnitModal(u)}
            onTargets={() => setTargetUnit(u)}
            onRule={(rule) => setRuleModal({ unit: u, rule })}
          />
        ))}
      </div>

      {units.length > 0 && (
        <CheckPanel
          data={counted}
          month={month}
          year={year}
          error={check.error}
        />
      )}

      {unitModal && (
        <KpiUnitModal
          unit={unitModal === "new" ? undefined : unitModal}
          options={options}
          onClose={() => setUnitModal(null)}
        />
      )}
      {targetUnit && targets && (
        <KpiTargetsModal
          unit={targetUnit}
          year={year}
          rulesFrom={rulesFrom}
          targets={targets}
          onClose={() => setTargetUnit(null)}
        />
      )}
      {ruleModal && (
        <KpiRuleModal
          unit={ruleModal.unit}
          rule={ruleModal.rule}
          options={options}
          rulesFrom={rulesFrom}
          year={year}
          month={month}
          onClose={() => setRuleModal(null)}
        />
      )}
    </div>
  );
}

/** Ô nhập KPI doanh số của một dòng trong tháng đang chọn: sửa → hiện nút lưu. */
function KpiCell({
  unit,
  year,
  month,
  value,
}: {
  unit: KpiUnit;
  year: number;
  month: number;
  value: number;
}) {
  const { saveTargets } = useKpiRuleMutations();
  const [draft, setDraft] = useState<number | null>(null);
  const dirty = draft !== null && draft !== value;
  const save = () =>
    draft !== null &&
    saveTargets.mutate(
      {
        id: unit.id,
        year,
        values: [{ month, productGroup: null, kpiValue: draft }],
      },
      { onSuccess: () => setDraft(null) },
    );
  return (
    <div
      className="flex items-center gap-1"
      onKeyDown={(e) => e.key === "Enter" && dirty && save()}>
      <span className="text-[12px] text-gray-500 whitespace-nowrap">
        KPI T{month}/{year}
      </span>
      <NumericInput
        value={draft ?? value}
        maxFractionDigits={0}
        disabled={saveTargets.isPending}
        onValueChange={setDraft}
        className={`w-40 border rounded-lg px-2 py-1 text-right text-[13px] bg-white focus:outline-none focus:ring-2 focus:ring-brand ${
          dirty ? "border-brand" : "border-gray-200"
        }`}
      />
      {dirty && (
        <>
          <button
            type="button"
            className={iconBtn}
            title="Lưu KPI"
            aria-label={`Lưu KPI ${unit.name}`}
            disabled={saveTargets.isPending}
            onClick={save}>
            <Check className="w-4 h-4 text-brand" />
          </button>
          <button
            type="button"
            className={iconBtn}
            title="Bỏ thay đổi"
            aria-label={`Bỏ thay đổi KPI ${unit.name}`}
            onClick={() => setDraft(null)}>
            <X className="w-4 h-4" />
          </button>
        </>
      )}
    </div>
  );
}

function UnitCard({
  unit,
  index,
  last,
  moving,
  options,
  year,
  month,
  kpi,
  count,
  onMove,
  onEdit,
  onTargets,
  onRule,
}: {
  unit: KpiUnit;
  index: number;
  last: boolean;
  moving: boolean;
  options?: KpiRuleOptions;
  year: number;
  month: number;
  /** KPI doanh số của tháng; undefined = đang tải. */
  kpi?: number;
  /** Số hoá đơn của tháng; undefined = đang tải / dòng đã tắt. */
  count?: KpiRuleCheck["units"][number];
  onMove: (step: -1 | 1) => void;
  onEdit: () => void;
  onTargets: () => void;
  onRule: (rule?: KpiRule) => void;
}) {
  const { saveUnit, removeUnit, saveRule, removeRule } = useKpiRuleMutations();
  return (
    <div
      className={`border border-gray-200 rounded-lg ${unit.isActive ? "" : "opacity-60"}`}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-gray-50 rounded-t-lg">
        <div className="flex flex-col">
          <button
            type="button"
            className="text-gray-400 hover:text-brand disabled:opacity-30"
            disabled={index === 0 || moving}
            title="Đưa lên trên"
            aria-label={`Đưa ${unit.name} lên trên`}
            onClick={() => onMove(-1)}>
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="text-gray-400 hover:text-brand disabled:opacity-30"
            disabled={last || moving}
            title="Đưa xuống dưới"
            aria-label={`Đưa ${unit.name} xuống dưới`}
            onClick={() => onMove(1)}>
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
        <span className="w-6 text-center text-[13px] font-semibold text-gray-400">
          {index + 1}
        </span>
        <div className="flex-1 min-w-[130px]">
          <div className="text-[14px] font-semibold">
            {unit.name}
            {count && (
              <span className="ml-2 text-[12px] font-normal text-gray-500">
                {formatNumber(count.invoices)} hoá đơn T{month}
              </span>
            )}
          </div>
          <div
            className="text-[12px]"
            style={{ color: "var(--dt-text-muted)" }}>
            Chỉ tiêu của {unit.userName} ({unit.code}) ·{" "}
            {unit.teamName ?? (
              <span className="text-red-600">
                chưa thuộc Team sale nên không hiện ở Kinh Doanh, Định Kì
              </span>
            )}
            {unit.note ? ` · ${unit.note}` : ""}
          </div>
        </div>
        {kpi !== undefined && (
          <KpiCell
            key={`${year}-${month}`}
            unit={unit}
            year={year}
            month={month}
            value={kpi}
          />
        )}
        <button
          type="button"
          className={iconBtn}
          title={`Nhập KPI cả năm ${year} và theo nhóm hàng`}
          aria-label={`Nhập KPI cả năm ${unit.name}`}
          onClick={onTargets}>
          <Table2 className="w-4 h-4" />
        </button>
        <label className="inline-flex items-center gap-1.5 text-[13px] text-gray-600">
          <input
            type="checkbox"
            checked={unit.isActive}
            disabled={saveUnit.isPending}
            onChange={(e) =>
              saveUnit.mutate({
                id: unit.id,
                data: { isActive: e.target.checked },
              })
            }
          />
          Bật
        </label>
        <button
          type="button"
          className={iconBtn}
          title="Sửa dòng KPI"
          aria-label={`Sửa ${unit.name}`}
          onClick={onEdit}>
          <Pencil className="w-4 h-4" />
        </button>
        <button
          type="button"
          className={iconBtn}
          title="Xoá dòng KPI"
          aria-label={`Xoá ${unit.name}`}
          onClick={() =>
            window.confirm(
              `Xoá dòng KPI "${unit.name}" và ${unit.rules.length} điều kiện của dòng này?`,
            ) && removeUnit.mutate(unit.id)
          }>
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      <div className="px-3 py-2 space-y-1.5">
        {unit.rules.map((r, i) => (
          <div
            key={r.id}
            className={`flex items-start gap-2 text-[13px] ${r.isActive ? "" : "opacity-50"}`}>
            <span className="w-12 pt-1 text-center">
              {i > 0 && (
                <b className="px-1.5 rounded bg-green-100 text-green-700 text-[11px]">
                  HOẶC
                </b>
              )}
            </span>
            <div className="flex-1 flex flex-wrap items-center gap-1.5 pt-0.5">
              <RuleText rule={r} options={options} />
              <RuleCount
                month={month}
                count={count?.rules.find((c) => c.ruleId === r.id)}
              />
            </div>
            <input
              type="checkbox"
              className="mt-1.5"
              title="Bật / tắt điều kiện"
              aria-label="Bật điều kiện"
              checked={r.isActive}
              disabled={saveRule.isPending}
              onChange={(e) =>
                saveRule.mutate({
                  id: r.id,
                  data: { isActive: e.target.checked },
                })
              }
            />
            <button
              type="button"
              className={iconBtn}
              title="Sửa điều kiện"
              aria-label="Sửa điều kiện"
              onClick={() => onRule(r)}>
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              className={iconBtn}
              title="Xoá điều kiện"
              aria-label="Xoá điều kiện"
              onClick={() =>
                window.confirm("Xoá điều kiện này?") && removeRule.mutate(r.id)
              }>
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        {!unit.rules.length && (
          <p className="text-[13px] text-gray-400">
            Chưa có điều kiện — dòng KPI này chưa nhận hoá đơn nào.
          </p>
        )}
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline"
          onClick={() => onRule()}>
          <Plus className="w-4 h-4" />
          {unit.rules.length ? "Thêm điều kiện HOẶC" : "Thêm điều kiện"}
        </button>
      </div>
    </div>
  );
}

/** Số hoá đơn của tháng khớp một điều kiện, cảnh báo khi không khớp hoá đơn nào. */
function RuleCount({
  month,
  count,
}: {
  month: number;
  count?: { hits: number; invoices: number };
}) {
  if (!count) return null;
  return (
    <span
      className={`px-2 py-0.5 rounded text-[12px] ${
        count.hits ? "bg-gray-100 text-gray-600" : "bg-amber-100 text-amber-700"
      }`}
      title="Khớp: hoá đơn thoả điều kiện này. Tính: phần được tính cho dòng KPI nhờ điều kiện này (trừ hoá đơn đã thuộc dòng xếp trên hoặc điều kiện trước).">
      T{month}: khớp {formatNumber(count.hits)}
      {count.hits
        ? count.invoices !== count.hits
          ? ` · tính ${formatNumber(count.invoices)}`
          : ""
        : " — kiểm tra lại điều kiện"}
    </span>
  );
}

function Chip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-soft text-brand-dark text-xs">
      <span className="opacity-70">{label}:</span>
      <b className="font-medium">{children}</b>
    </span>
  );
}

/** Các ô của một điều kiện dạng chip, nối bằng VÀ. */
function RuleText({
  rule,
  options,
}: {
  rule: KpiRule;
  options?: KpiRuleOptions;
}) {
  return (
    <>
      {ruleParts(rule, options).map((p, i) => (
        <span key={p.key} className="inline-flex items-center gap-1.5">
          {i > 0 && (
            <b className="px-1.5 rounded bg-amber-100 text-amber-700 text-[11px]">
              VÀ
            </b>
          )}
          <Chip label={p.label}>{p.text}</Chip>
        </span>
      ))}
      {rule.note && (
        <span className="text-[12px] text-gray-400">({rule.note})</span>
      )}
    </>
  );
}

function Samples({ codes }: { codes: string[] }) {
  return (
    <span className="inline-flex flex-wrap gap-x-2">
      {codes.map((c) => (
        <CodeLink key={c} entity="invoice" code={c} />
      ))}
    </span>
  );
}

/** Áp quy tắc đang lưu lên hoá đơn tháng đang chọn: trùng và không ai nhận. */
function CheckPanel({
  data,
  year,
  month,
  error,
}: {
  data?: KpiRuleCheck;
  year: number;
  month: number;
  error: Error | null;
}) {
  const unmatched = (data?.unmatched ?? []).reduce((s, r) => s + r.invoices, 0);
  return (
    <div className="border border-gray-200 rounded-lg">
      <div className="px-3 py-2 bg-gray-50 rounded-t-lg">
        <div className="text-[14px] font-semibold">
          Kiểm tra quy tắc — tháng {month}/{year}
        </div>
        <div className="text-[12px]" style={{ color: "var(--dt-text-muted)" }}>
          Áp quy tắc đang lưu lên hoá đơn của tháng (không xét bản chốt).
        </div>
      </div>
      <div className="p-3 space-y-3 text-[13px]">
        {error && (
          <p className="text-red-600">Không kiểm tra được: {error.message}</p>
        )}
        {!data && !error && <p className="text-gray-400">Đang tải...</p>}
        {data && (
          <>
            <div className="flex flex-wrap gap-2">
              <Stat label="Tổng hoá đơn" value={data.total} />
              {data.units.map((u) => (
                <Stat key={u.unitId} label={u.name} value={u.invoices} />
              ))}
              <Stat label="Không ai nhận" value={unmatched} warn />
            </div>
            <CheckTable
              title="Hoá đơn khớp nhiều dòng"
              empty="Không có hoá đơn nào khớp nhiều dòng."
              head={["Khớp với", "Tính cho", "Hoá đơn", "Ví dụ"]}
              rows={data.overlaps.map((o) => [
                o.names.join(" + "),
                o.names[0],
                formatNumber(o.invoices),
                <Samples key="s" codes={o.samples} />,
              ])}
            />
            <CheckTable
              title="Hoá đơn không ai nhận"
              empty="Mọi hoá đơn đều có dòng KPI."
              head={["Sale PIC", "Loại khách", "Hoá đơn", "Khách", "Ví dụ"]}
              rows={data.unmatched.map((r) => [
                r.salePic ?? "Chưa có Sale PIC",
                r.customerType ?? "Chưa phân loại",
                formatNumber(r.invoices),
                formatNumber(r.customers),
                <Samples key="s" codes={r.samples} />,
              ])}
            />
          </>
        )}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  warn,
}: {
  label: string;
  value: number;
  warn?: boolean;
}) {
  return (
    <div
      className={`px-3 py-1.5 rounded-lg ${
        warn && value ? "bg-amber-100 text-amber-700" : "bg-gray-50"
      }`}>
      <div className="text-[12px] opacity-80">{label}</div>
      <div className="text-[15px] font-semibold dt-mono">
        {formatNumber(value)}
      </div>
    </div>
  );
}

function CheckTable({
  title,
  head,
  rows,
  empty,
}: {
  title: string;
  head: string[];
  rows: ReactNode[][];
  empty: string;
}) {
  return (
    <div>
      <div className="mb-1 font-medium">{title}</div>
      {rows.length ? (
        <div className="border rounded-lg overflow-auto max-h-72">
          <table className="w-full text-[13px]">
            <thead className="bg-gray-50 text-left text-[12px] text-gray-500 sticky top-0">
              <tr>
                {head.map((h) => (
                  <th key={h} className="p-2 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t">
                  {r.map((c, j) => (
                    <td key={j} className="p-2">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-gray-400">{empty}</p>
      )}
    </div>
  );
}
