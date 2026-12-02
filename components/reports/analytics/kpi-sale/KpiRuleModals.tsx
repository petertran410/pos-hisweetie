"use client";

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Filter, Target, Users, X } from "lucide-react";
import { DatePickerInput } from "@/components/ui/DatePickerInput";
import { NumericInput } from "@/components/ui/NumericInput";
import { LoadingButton } from "@/components/ui/LoadingButton";
import { FilterMultiSelect } from "@/components/ui/filters";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";
import { TagsInput } from "@/components/reports/analytics/shared/TagsInput";
import type {
  KpiRule,
  KpiRuleOptions,
  KpiUnit,
  KpiUnitTarget,
} from "@/lib/api/analytics-kpi-sale";
import {
  useKpiRuleMutations,
  useKpiRulePreview,
  type KpiPreviewInput,
} from "@/lib/hooks/useAnalyticsKpiSale";
import { formatNumber } from "@/lib/utils";
import { kpiMonthOptions } from "./kpiFormat";
import { ruleParts } from "./kpiRuleText";

const inputCls =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand";
const btnPlain =
  "px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600";
const btnMain =
  "px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-50";

function Modal({
  icon,
  title,
  wide,
  onClose,
  footer,
  children,
}: {
  icon: ReactNode;
  title: string;
  wide?: boolean;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className={`bg-white rounded-lg w-full ${wide ? "max-w-3xl" : "max-w-lg"} max-h-[92vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            {icon}
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-4">{children}</div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          {footer}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Field({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

const personLabel = (p: KpiRuleOptions["people"][number]) =>
  `${p.name} (${p.code})${p.isActive ? "" : " — ngừng hoạt động"}`;

/** Thêm / sửa dòng KPI. */
export function KpiUnitModal({
  unit,
  options,
  onClose,
}: {
  unit?: KpiUnit;
  options?: KpiRuleOptions;
  onClose: () => void;
}) {
  const { saveUnit } = useKpiRuleMutations();
  const [name, setName] = useState(unit?.name ?? "");
  const [userId, setUserId] = useState(unit ? String(unit.userId) : "");
  const [note, setNote] = useState(unit?.note ?? "");
  const valid = !!name.trim() && !!userId;
  const pickUser = (id: string) => {
    setUserId(id);
    const p = options?.people.find((x) => String(x.id) === id);
    if (p && !name.trim()) setName(p.name);
  };
  return (
    <Modal
      icon={<Target className="w-5 h-5 text-brand" />}
      title={unit ? "Sửa dòng KPI" : "Thêm dòng KPI"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btnPlain} onClick={onClose}>
            Đóng
          </button>
          <LoadingButton
            className={btnMain}
            disabled={!valid}
            loading={saveUnit.isPending}
            onClick={() =>
              saveUnit.mutate(
                {
                  id: unit?.id,
                  data: {
                    name: name.trim(),
                    userId: Number(userId),
                    note: note.trim() || null,
                  },
                },
                { onSuccess: onClose },
              )
            }>
            Lưu
          </LoadingButton>
        </>
      }>
      <Field
        label="Nhân viên gắn chỉ tiêu"
        required
        hint="Chỉ tiêu, điều kiện tính thu nhập và team của dòng KPI lấy theo nhân viên này. Mỗi nhân viên chỉ gắn một dòng KPI.">
        <AnalyticsSelect
          className="w-full"
          size="form"
          value={userId}
          onChange={pickUser}
          placeholder="Chọn nhân viên"
          options={(options?.people ?? []).map((p) => ({
            value: p.id,
            label: personLabel(p),
          }))}
        />
      </Field>
      <Field
        label="Tên hiển thị"
        required
        hint="Tên trên báo cáo, vd “Thương hiệu”, “Chuỗi Thanh”.">
        <input
          className={inputCls}
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field label="Ghi chú">
        <input
          className={inputCls}
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </Modal>
  );
}

/** Chuỗi có trong tên (nguyên cụm, không phân biệt hoa thường) — giống cách dò ở backend. */
function hasWord(name: string, word: string): boolean {
  const n = name.normalize("NFC").toLowerCase();
  const w = word.normalize("NFC").toLowerCase();
  const joined = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
  for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + 1))
    if (!joined(n[i - 1]) && !joined(n[i + w.length])) return true;
  return false;
}

type Draft = Omit<KpiRule, "id" | "unitId" | "isActive">;

/** Thêm / sửa một điều kiện của dòng KPI, kèm xem thử khách khớp. */
export function KpiRuleModal({
  unit,
  rule,
  options,
  rulesFrom,
  year,
  month,
  onClose,
}: {
  unit: KpiUnit;
  rule?: KpiRule;
  options?: KpiRuleOptions;
  rulesFrom: string;
  /** Tháng dùng để đếm hoá đơn khi xem thử. */
  year: number;
  month: number;
  onClose: () => void;
}) {
  const { saveRule } = useKpiRuleMutations();
  const [d, setD] = useState<Draft>({
    sellerIds: rule?.sellerIds ?? [],
    salePicIds: rule?.salePicIds ?? [],
    customerGroupIds: rule?.customerGroupIds ?? [],
    groupNameContains: rule?.groupNameContains ?? [],
    nameContains: rule?.nameContains ?? [],
    validFrom: rule?.validFrom ?? null,
    validTo: rule?.validTo ?? null,
    note: rule?.note ?? null,
  });
  const [previewInput, setPreviewInput] = useState<KpiPreviewInput | null>(
    null,
  );
  const [more, setMore] = useState(
    !!rule &&
      (rule.groupNameContains.length > 0 ||
        !!rule.validFrom ||
        !!rule.validTo ||
        !!rule.note),
  );
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }));
  // Chuỗi trong "tên nhóm chứa" mà không nhóm nào có → nhiều khả năng điền nhầm ô.
  const lostWords = options
    ? d.groupNameContains.filter(
        (w) => !options.groups.some((g) => hasWord(g.name, w)),
      )
    : [];
  const moveToName = () =>
    set({
      groupNameContains: d.groupNameContains.filter(
        (w) => !lostWords.includes(w),
      ),
      nameContains: [
        ...d.nameContains,
        ...lostWords.filter((w) => !d.nameContains.includes(w)),
      ],
    });
  const parts = ruleParts(d, options);
  const hasCustomer =
    d.salePicIds.length +
      d.customerGroupIds.length +
      d.groupNameContains.length +
      d.nameContains.length >
    0;
  const badDates = !!d.validFrom && !!d.validTo && d.validFrom > d.validTo;
  const valid = (hasCustomer || d.sellerIds.length > 0) && !badDates;
  const people = (options?.people ?? []).map((p) => ({
    value: String(p.id),
    label: personLabel(p),
  }));
  const groups = (options?.groups ?? []).map((g) => ({
    value: String(g.id),
    label: g.name,
  }));
  const multi = (
    key: "sellerIds" | "salePicIds" | "customerGroupIds",
    list: { value: string; label: string }[],
    unitLabel: string,
  ) => (
    <FilterMultiSelect
      options={list}
      values={d[key].map(String)}
      onChange={(v) => set({ [key]: v.map(Number) })}
      placeholder="Không xét"
      searchable
      multiLabel={(n) => `${formatNumber(n)} ${unitLabel}`}
    />
  );
  return (
    <Modal
      wide
      icon={<Filter className="w-5 h-5 text-brand" />}
      title={`${rule ? "Sửa" : "Thêm"} điều kiện — ${unit.name}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={`${btnPlain} inline-flex items-center gap-1.5 disabled:opacity-50`}
            disabled={!valid}
            onClick={() =>
              setPreviewInput({
                year,
                month,
                rule: {
                  sellerIds: d.sellerIds,
                  salePicIds: d.salePicIds,
                  customerGroupIds: d.customerGroupIds,
                  groupNameContains: d.groupNameContains,
                  nameContains: d.nameContains,
                  validFrom: d.validFrom,
                  validTo: d.validTo,
                },
              })
            }>
            <Users className="w-4 h-4" /> Xem thử
          </button>
          <div className="flex-1" />
          <button type="button" className={btnPlain} onClick={onClose}>
            Đóng
          </button>
          <LoadingButton
            className={btnMain}
            disabled={!valid}
            loading={saveRule.isPending}
            onClick={() =>
              saveRule.mutate(
                {
                  id: rule?.id,
                  data: rule ? { ...d } : { ...d, unitId: unit.id },
                },
                { onSuccess: onClose },
              )
            }>
            Lưu
          </LoadingButton>
        </>
      }>
      <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-700">
        Điền nhiều ô thì hoá đơn phải <b>đúng CẢ các ô</b> mới được tính. Nếu ý
        bạn là <b>đúng một trong các cách</b>, mỗi cách hãy tạo một điều kiện
        riêng (nút “Thêm điều kiện HOẶC”).
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Người bán" hint="Người bán trên hoá đơn.">
          {multi("sellerIds", people, "người")}
        </Field>
        <Field label="Sale PIC" hint="Ô Sale PIC trên thông tin khách hàng.">
          {multi("salePicIds", people, "người")}
        </Field>
        <Field label="Nhóm khách">
          {multi("customerGroupIds", groups, "nhóm")}
        </Field>
        <Field
          label="Tên khách chứa"
          hint="Nguyên cụm, không phân biệt hoa thường: A2 khớp “Đại lý A2 Hà Nội”, không khớp “A20”.">
          <TagsInput
            values={d.nameContains}
            onChange={(v) => set({ nameContains: v })}
            placeholder="Gõ rồi Enter, vd A2"
          />
        </Field>
      </div>

      <button
        type="button"
        className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-brand"
        onClick={() => setMore((m) => !m)}>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${more ? "" : "-rotate-90"}`}
        />
        Nâng cao: nhóm theo tên, ngày hiệu lực, ghi chú
      </button>
      {more && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Field
              label="Gồm cả các nhóm khách có tên chứa"
              hint="Dùng khi có nhiều nhóm cùng kiểu tên, vd “Setup” lấy mọi nhóm có chữ Setup, kể cả nhóm tạo sau này. Đây là tên NHÓM, không phải tên khách.">
              <TagsInput
                values={d.groupNameContains}
                onChange={(v) => set({ groupNameContains: v })}
                placeholder="Gõ rồi Enter"
              />
            </Field>
          </div>
          <Field label="Từ ngày" hint="Để trống: từ khi áp dụng quy tắc.">
            <div className="flex items-center gap-2">
              <DatePickerInput
                value={d.validFrom ?? ""}
                minDate={rulesFrom}
                onChange={(v) => set({ validFrom: v || null })}
                placeholder="Không giới hạn"
              />
              <ClearDate
                show={!!d.validFrom}
                onClick={() => set({ validFrom: null })}
              />
            </div>
          </Field>
          <Field label="Đến ngày" hint="Dùng khi bàn giao khách.">
            <div className="flex items-center gap-2">
              <DatePickerInput
                value={d.validTo ?? ""}
                minDate={d.validFrom ?? rulesFrom}
                onChange={(v) => set({ validTo: v || null })}
                placeholder="Không giới hạn"
              />
              <ClearDate
                show={!!d.validTo}
                onClick={() => set({ validTo: null })}
              />
            </div>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Ghi chú">
              <input
                className={inputCls}
                value={d.note ?? ""}
                maxLength={500}
                onChange={(e) => set({ note: e.target.value || null })}
              />
            </Field>
          </div>
        </div>
      )}

      {lostWords.length > 0 && (
        <div className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-700 flex flex-wrap items-center gap-2">
          <span className="flex-1 min-w-[220px]">
            Không nhóm khách nào có chữ “{lostWords.join("”, “")}”. Nếu muốn tìm
            trong <b>tên khách</b>, hãy chuyển sang ô “Tên khách chứa”.
          </span>
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg bg-white border text-sm font-medium"
            onClick={moveToName}>
            Chuyển sang Tên khách chứa
          </button>
        </div>
      )}

      <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
        <span className="text-gray-500">Hoá đơn được tính khi: </span>
        {parts.length ? (
          parts.map((p, i) => (
            <span key={p.key}>
              {i > 0 && (
                <b className="mx-1 px-1.5 rounded bg-amber-100 text-amber-700 text-xs">
                  VÀ
                </b>
              )}
              {p.sentence}
            </span>
          ))
        ) : (
          <span className="text-gray-400">chưa chọn ô nào</span>
        )}
      </div>
      {badDates && (
        <p className="text-sm text-red-600">“Từ ngày” phải trước “Đến ngày”.</p>
      )}
      {previewInput && <Preview input={previewInput} />}
    </Modal>
  );
}

function ClearDate({ show, onClick }: { show: boolean; onClick: () => void }) {
  if (!show) return null;
  return (
    <button
      type="button"
      title="Bỏ chọn ngày"
      aria-label="Bỏ chọn ngày"
      className="p-1.5 rounded hover:bg-gray-100 text-gray-500"
      onClick={onClick}>
      <X className="w-4 h-4" />
    </button>
  );
}

function Preview({ input }: { input: KpiPreviewInput }) {
  const { data, isLoading, error } = useKpiRulePreview(input);
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <div
        className={`px-3 py-2 text-sm font-medium ${
          data && !data.invoices
            ? "bg-amber-100 text-amber-700"
            : "bg-gray-50 text-gray-700"
        }`}>
        {error ? (
          `Không xem thử được: ${error.message}`
        ) : isLoading || !data ? (
          "Đang tìm..."
        ) : (
          <>
            Tháng {input.month}/{input.year}:{" "}
            <b>{formatNumber(data.invoices)} hoá đơn</b> khớp điều kiện này
            {data.total > 0 &&
              ` · ${formatNumber(data.total)} khách đang hoạt động thoả phần điều kiện về khách${
                data.total > data.rows.length
                  ? ` (hiện ${formatNumber(data.rows.length)} khách đầu)`
                  : ""
              }`}
          </>
        )}
      </div>
      {!!data?.rows.length && (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-gray-50 text-left text-[12px] text-gray-500 sticky top-0">
              <tr>
                <th className="p-2">Mã khách</th>
                <th className="p-2">Tên khách</th>
                <th className="p-2">Sale PIC</th>
                <th className="p-2">Nhóm khách</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={`${r.code}|${i}`} className="border-t">
                  <td className="p-2 whitespace-nowrap">{r.code}</td>
                  <td className="p-2">{r.name}</td>
                  <td className="p-2 whitespace-nowrap">
                    {r.salePic ?? "Chưa có"}
                  </td>
                  <td className="p-2 text-gray-500">{r.groups}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Các nhóm hàng có chỉ tiêu (Bảng Cơ Cấu Sản Phẩm); null = KPI doanh số. */
const TARGET_COLS: { group: string | null; label: string }[] = [
  { group: null, label: "KPI doanh số" },
  ...["Nhóm A", "Nhóm B", "Nhóm C", "Nhóm D", "Chưa Phân Loại"].map((g) => ({
    group: g,
    label: g,
  })),
];

/** Nhập KPI cả năm của một dòng KPI: doanh số và từng nhóm hàng. */
export function KpiTargetsModal({
  unit,
  year,
  rulesFrom,
  targets,
  onClose,
}: {
  unit: KpiUnit;
  year: number;
  rulesFrom: string;
  targets: KpiUnitTarget[];
  onClose: () => void;
}) {
  const { saveTargets } = useKpiRuleMutations();
  const months = kpiMonthOptions(year, rulesFrom).map((m) => Number(m.value));
  const key = (month: number, group: string | null) =>
    `${month}|${group ?? ""}`;
  const saved = new Map(
    targets
      .filter((t) => t.unitId === unit.id)
      .map((t) => [key(t.month, t.productGroup), t.kpiValue]),
  );
  const [draft, setDraft] = useState<Record<string, number>>({});
  const valueOf = (m: number, g: string | null) =>
    draft[key(m, g)] ?? saved.get(key(m, g)) ?? 0;
  const changed = months.flatMap((month) =>
    TARGET_COLS.filter(
      ({ group }) =>
        draft[key(month, group)] !== undefined &&
        draft[key(month, group)] !== (saved.get(key(month, group)) ?? 0),
    ).map(({ group }) => ({
      month,
      productGroup: group,
      kpiValue: draft[key(month, group)],
    })),
  );
  return (
    <Modal
      wide
      icon={<Target className="w-5 h-5 text-brand" />}
      title={`KPI năm ${year} — ${unit.name}`}
      onClose={onClose}
      footer={
        <>
          <span className="flex-1 text-sm text-gray-500">
            {changed.length
              ? `${formatNumber(changed.length)} ô chưa lưu`
              : "Chưa đổi ô nào"}
          </span>
          <button type="button" className={btnPlain} onClick={onClose}>
            Đóng
          </button>
          <LoadingButton
            className={btnMain}
            disabled={!changed.length}
            loading={saveTargets.isPending}
            onClick={() =>
              saveTargets.mutate(
                { id: unit.id, year, values: changed },
                { onSuccess: onClose },
              )
            }>
            Lưu
          </LoadingButton>
        </>
      }>
      <p className="text-sm text-gray-500">
        <b>KPI doanh số</b> dùng cho % hiệu quả và Còn lại. KPI từng nhóm hàng
        dùng cho Bảng Cơ Cấu Sản Phẩm, có thể để 0.
      </p>
      <div className="border rounded-lg overflow-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
            <tr>
              <th className="p-2 whitespace-nowrap">Tháng</th>
              {TARGET_COLS.map((c) => (
                <th key={c.label} className="p-2 text-right whitespace-nowrap">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m} className="border-t">
                <td className="p-2 whitespace-nowrap font-medium">Tháng {m}</td>
                {TARGET_COLS.map(({ group, label }) => (
                  <td key={label} className="p-1.5 min-w-[118px]">
                    <NumericInput
                      value={valueOf(m, group)}
                      maxFractionDigits={0}
                      onValueChange={(v) =>
                        setDraft((d) => ({ ...d, [key(m, group)]: v }))
                      }
                      className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-right text-[13px] focus:outline-none focus:ring-2 focus:ring-brand"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
