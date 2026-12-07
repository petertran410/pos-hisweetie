"use client";

import { Fragment, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { FilterSearchableSelect } from "@/components/ui/filters";
import { TablePagination } from "@/components/shared/TablePagination";
import { DinhKiConfigPanel } from "./dinh-ki/DinhKiConfigPanel";
import { ExpenseGroupsTab } from "./ExpenseGroupsTab";
import { KinhDoanhConfigPanel } from "./kinh-doanh/KinhDoanhConfigPanel";
import { KhachHangConfigPanel } from "./khach-hang/KhachHangConfigPanel";
import { KhachHangDlclConfigPanel } from "./khach-hang-dlcl/KhachHangDlclConfigPanel";
import { KpiSaleConfigPanel } from "./kpi-sale/KpiSaleConfigPanel";
import { MuaHangConfigPanel } from "./mua-hang/MuaHangConfigPanel";
import { QuanTriConfigPanel } from "./quan-tri/QuanTriConfigPanel";
import {
  analyticsReportApi,
  type ParentRule,
  type ProductGroupRow,
  type VisualGroupRule,
  type VisualGroupRuleInput,
  type SaleTeam,
} from "@/lib/api/analytics-reports";
import {
  useAnalyticsConfigMutation,
  useParentPreview,
  useParentRules,
  useProductGroups,
  useVisualGroupRuleOptions,
  useVisualGroupRules,
  useSaleTeams,
  useTeamMembers,
} from "@/lib/hooks/useAnalyticsReports";
import { AnalyticsSelect } from "@/components/reports/analytics/shared/AnalyticsSelect";
import { formatNumber, formatNumberInput, parseNumberInput } from "@/lib/utils";
import { VISUAL_GROUPS } from "./kinh-doanh/kdConstants";

type Tab =
  | "parent"
  | "teams"
  | "members"
  | "groups"
  | "visual-groups"
  | "kinh-doanh"
  | "khach-hang"
  | "quan-tri"
  | "nhom-chi-phi"
  | "dlcl"
  | "hang-tuan"
  | "kpi-sale"
  | "mua-hang";

const TABS: { key: Tab; label: string; hint: string }[] = [
  {
    key: "parent",
    label: "Gộp khách (khách cha)",
    hint: "Quy tắc gộp khách vào chuỗi / khách buôn. Quy tắc có thứ tự nhỏ hơn được xét trước, khớp quy tắc đầu tiên thì dừng; không khớp thì giữ tên khách.",
  },
  {
    key: "teams",
    label: "Team sale",
    hint: "Chỉ hoá đơn của nhân viên thuộc team có bật “Tính là sale” mới được đưa vào báo cáo. Riêng Kinh Doanh từ 01/11/2026: hoá đơn khớp quy tắc tính KPI (tab KPI Sale), team là team của nhân viên gắn dòng KPI.",
  },
  {
    key: "members",
    label: "Nhân viên theo team",
    hint: "Gán nhân viên vào team. Nhân viên chưa có team sẽ không được tính số liệu. Kinh Doanh từ 01/11/2026 chỉ cần nhân viên gắn dòng KPI có team.",
  },
  {
    key: "groups",
    label: "Nhóm hàng 2026",
    hint: "Mã hàng → Nhóm A–D. Mã chưa có ở đây: hàng tạo sau 01/12/2025 tự vào Nhóm C (thương hiệu) / Nhóm B (thương mại, OEM), còn lại “Chưa Phân Loại”.",
  },
  {
    key: "visual-groups",
    label: "Nhóm hàng hiển thị",
    hint: "Quy tắc xếp sản phẩm vào nhóm hiển thị (1.Boduo, 2.Trong nước…) — thay cột tính của Power BI. Xét từ trên xuống theo Thứ tự, sản phẩm khớp quy tắc đầu tiên thì vào nhóm đó; không khớp quy tắc nào → Khác. Ô “bất kỳ” = không xét điều kiện đó. Muốn gán riêng 1 mã / 1 thương hiệu: thêm quy tắc có Thứ tự nhỏ hơn.",
  },
  {
    key: "kinh-doanh",
    label: "Kinh Doanh",
    hint: "Chỉ tiêu theo nhóm hàng (sale), hương vị mứt (báo cáo Kinh Doanh).",
  },
  {
    key: "khach-hang",
    label: "Danh sách khách",
    hint: "Danh sách khách key theo sale (thay file Excel SharePoint), VIP lớp 2, sale phụ trách và quy tắc gán sale (Kinh Doanh › Khách Hàng).",
  },
  {
    key: "quan-tri",
    label: "Loại trừ nội bộ",
    hint: "Khách / nhân viên nội bộ: mặc định bỏ khỏi số liệu Kinh Doanh (công tắc “Bỏ nội bộ / Gồm nội bộ” trên thanh lọc) và bỏ qua khi tính ngày bán đầu tiên của sản phẩm.",
  },
  {
    key: "nhom-chi-phi",
    label: "Nhóm chi phí",
    hint: "Khoản mục chi (phiếu chi nội bộ, đơn Lark PHIẾU CHI, hàng hủy, xuất dùng nội bộ) → nhóm của báo cáo Lãi thuần (BC Định Kì › Tài chính). Khoản mục chưa khớp luật mặc định nằm ở “Chưa phân nhóm” và vẫn bị trừ vào lãi cho tới khi được xếp nhóm. “Không tính vào lãi lỗ”: trả NCC, mua TSCĐ, tạm ứng, hoàn tiền khách — tiền đã chi nhưng đã tính ở chỗ khác.",
  },
  {
    key: "dlcl",
    label: "Đại lý chiến lược",
    hint: "Chương trình ĐLCL (Lermao, Mứt Lermao, Boduo, Phượng Hoàng) và danh sách đại lý / khách theo từng chương trình (báo cáo Khách Hàng › ĐLCL).",
  },
  {
    key: "kpi-sale",
    label: "KPI Sale",
    hint: "Quy tắc tính KPI (từ 01/11/2026), chốt tháng, chỉ tiêu doanh số theo nhân viên / tháng và theo nhóm hàng, quy tắc thu nhập (báo cáo KPI Sale, Kinh Doanh, Hằng Tuần).",
  },
  {
    key: "hang-tuan",
    label: "Hằng Tuần",
    hint: "Nhân viên và nhóm “Người Bán” của báo cáo Hằng Tuần.",
  },
  {
    key: "mua-hang",
    label: "Mua hàng",
    hint: "Gộp mã hàng, nhân viên loại khỏi số bán, thông số mua hàng (nhà máy, đặt tối thiểu, tồn tối thiểu, quy đổi thùng), rebate (báo cáo Chuyển Kho, Thu Mua).",
  },
];

const MATCH_TYPE_OPTIONS = [
  { value: "name_contains", label: "Tên khách chứa" },
  { value: "code", label: "Mã khách là" },
];

const inputCls =
  "w-full border rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-[var(--dt-primary)]";
const iconBtn =
  "p-1.5 rounded-md hover:bg-gray-100 text-gray-500 disabled:opacity-40";

export function AnalyticsConfigTables() {
  // ?tab=nhom-chi-phi (link "khoản mục chưa phân nhóm" của BC Định Kì › Tài chính) mở thẳng tab đó.
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => {
    const t = params.get("tab");
    return TABS.find((x) => x.key === t)?.key ?? "parent";
  });
  const current = TABS.find((t) => t.key === tab)!;
  return (
    <div className="dt-panel">
      <div
        className="flex flex-wrap gap-1 px-4 pt-3 border-b"
        style={{ borderColor: "var(--dt-border)" }}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-2 text-[13px] font-semibold border-b-2 -mb-px ${
              tab === t.key
                ? "border-[var(--dt-primary)] text-[var(--dt-primary)]"
                : "border-transparent text-gray-500"
            }`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="p-4 space-y-3">
        <p className="text-[12.5px]" style={{ color: "var(--dt-text-muted)" }}>
          {current.hint}
        </p>
        {tab === "parent" && <ParentRulesTab />}
        {tab === "teams" && <TeamsTab />}
        {tab === "members" && <MembersTab />}
        {tab === "groups" && <ProductGroupsTab />}
        {tab === "visual-groups" && <VisualGroupRulesTab />}
        {tab === "kinh-doanh" && <KinhDoanhConfigPanel />}
        {tab === "khach-hang" && <KhachHangConfigPanel />}
        {tab === "quan-tri" && <QuanTriConfigPanel />}
        {tab === "nhom-chi-phi" && <ExpenseGroupsTab />}
        {tab === "dlcl" && <KhachHangDlclConfigPanel />}
        {tab === "kpi-sale" && <KpiSaleConfigPanel />}
        {tab === "hang-tuan" && <DinhKiConfigPanel />}
        {tab === "mua-hang" && <MuaHangConfigPanel />}
      </div>
    </div>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative w-full max-w-xs">
      <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        className={`${inputCls} pl-8`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

// ── Quy tắc khách cha ─────────────────────────────────────────────────────────
type RuleDraft = Pick<
  ParentRule,
  "matchType" | "pattern" | "parentName" | "priority"
>;

function ParentRulesTab() {
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState("");
  const { data: rules = [], isLoading } = useParentRules(search);
  const { data: previewRows = [] } = useParentPreview(preview);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<RuleDraft>({
    matchType: "name_contains",
    pattern: "",
    parentName: "",
    priority: 0,
  });

  const create = useAnalyticsConfigMutation(
    (d: RuleDraft) => analyticsReportApi.createParentRule(d),
    "Đã thêm quy tắc",
  );
  const update = useAnalyticsConfigMutation(
    ({ id, data }: { id: number; data: Partial<ParentRule> }) =>
      analyticsReportApi.updateParentRule(id, data),
    "Đã lưu quy tắc",
  );
  const remove = useAnalyticsConfigMutation(
    (id: number) => analyticsReportApi.deleteParentRule(id),
    "Đã xoá quy tắc",
  );

  const startNew = () => {
    const maxPrio = rules.reduce((m, r) => Math.max(m, r.priority), 0);
    setDraft({
      matchType: "name_contains",
      pattern: "",
      parentName: "",
      priority: maxPrio + 10,
    });
    setEditing("new");
  };
  const startEdit = (r: ParentRule) => {
    setDraft({
      matchType: r.matchType,
      pattern: r.pattern,
      parentName: r.parentName,
      priority: r.priority,
    });
    setEditing(r.id);
  };
  const save = () => {
    if (!draft.pattern.trim() || !draft.parentName.trim()) return;
    const done = { onSuccess: () => setEditing(null) };
    if (editing === "new") create.mutate(draft, done);
    else if (typeof editing === "number")
      update.mutate({ id: editing, data: draft }, done);
  };

  const editRow = (
    <tr className="bg-[#F4FBFC]">
      <td className="p-2 w-24">
        <input
          type="text"
          inputMode="numeric"
          className={inputCls}
          value={formatNumberInput(String(draft.priority))}
          onChange={(e) =>
            setDraft({ ...draft, priority: parseNumberInput(e.target.value) })
          }
        />
      </td>
      <td className="p-2 w-44">
        <AnalyticsSelect
          options={MATCH_TYPE_OPTIONS}
          value={draft.matchType}
          onChange={(v) =>
            setDraft({ ...draft, matchType: v as RuleDraft["matchType"] })
          }
          className="w-full"
        />
      </td>
      <td className="p-2">
        <input
          className={inputCls}
          value={draft.pattern}
          onChange={(e) => setDraft({ ...draft, pattern: e.target.value })}
          placeholder="vd: Mixue / KH000123"
        />
      </td>
      <td className="p-2">
        <input
          className={inputCls}
          value={draft.parentName}
          onChange={(e) => setDraft({ ...draft, parentName: e.target.value })}
          placeholder="vd: Chuỗi Mixue"
        />
      </td>
      <td />
      <td className="p-2 text-right whitespace-nowrap">
        <button
          type="button"
          className={iconBtn}
          onClick={save}
          disabled={create.isPending || update.isPending}
          title="Lưu">
          <Check className="w-4 h-4 text-[var(--dt-primary)]" />
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={() => setEditing(null)}
          title="Huỷ">
          <X className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div className="space-y-2 min-w-0">
        <div className="flex items-center gap-2">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Tìm mẫu / khách cha…"
          />
          <div className="flex-1" />
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-[13px]">
            <Plus className="w-4 h-4" /> Thêm quy tắc
          </button>
        </div>
        <div className="border rounded-lg overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
              <tr>
                <th className="p-2 w-24">Thứ tự</th>
                <th className="p-2 w-44">Kiểu</th>
                <th className="p-2">Mẫu</th>
                <th className="p-2">Khách cha</th>
                <th className="p-2 w-16">Bật</th>
                <th className="p-2 w-24" />
              </tr>
            </thead>
            <tbody>
              {editing === "new" && editRow}
              {isLoading && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-400">
                    Đang tải…
                  </td>
                </tr>
              )}
              {rules.map((r) =>
                editing === r.id ? (
                  <Fragment key={r.id}>{editRow}</Fragment>
                ) : (
                  <tr
                    key={r.id}
                    className={`border-t ${r.isActive ? "" : "opacity-50"}`}>
                    <td className="p-2 dt-mono">{formatNumber(r.priority)}</td>
                    <td className="p-2">
                      {r.matchType === "code"
                        ? "Mã khách là"
                        : "Tên khách chứa"}
                    </td>
                    <td className="p-2 font-medium">{r.pattern}</td>
                    <td className="p-2">{r.parentName}</td>
                    <td className="p-2">
                      <input
                        type="checkbox"
                        checked={r.isActive}
                        onChange={(e) =>
                          update.mutate({
                            id: r.id,
                            data: { isActive: e.target.checked },
                          })
                        }
                      />
                    </td>
                    <td className="p-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        className={iconBtn}
                        onClick={() => startEdit(r)}
                        title="Sửa">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className={iconBtn}
                        title="Xoá"
                        onClick={() =>
                          window.confirm(
                            `Xoá quy tắc "${r.pattern}" → "${r.parentName}"?`,
                          ) && remove.mutate(r.id)
                        }>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="border rounded-lg p-3 space-y-2 self-start">
        <div className="text-[13px] font-semibold">Thử quy tắc</div>
        <p className="text-[12px] text-gray-500">
          Nhập tên hoặc mã khách để xem khách được gộp vào khách cha nào (theo
          quy tắc đang bật).
        </p>
        <SearchBox
          value={preview}
          onChange={setPreview}
          placeholder="Tên / mã khách…"
        />
        <ul className="max-h-[420px] overflow-y-auto divide-y text-[12.5px]">
          {previewRows.map((r) => (
            <li key={r.code} className="py-1.5">
              <div className="font-medium">{r.name}</div>
              <div className="text-gray-500">
                {r.code} →{" "}
                <span className="text-[var(--dt-primary)] font-medium">
                  {r.parent_name}
                </span>
              </div>
            </li>
          ))}
          {preview.trim().length >= 2 && !previewRows.length && (
            <li className="py-2 text-gray-400">Không tìm thấy khách</li>
          )}
        </ul>
      </div>
    </div>
  );
}

// ── Team sale ─────────────────────────────────────────────────────────────────
type TeamDraft = {
  code: string;
  name: string;
  isSale: boolean;
  sortOrder: number;
};

function TeamsTab() {
  const { data: teams = [] } = useSaleTeams();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<TeamDraft>({
    code: "",
    name: "",
    isSale: true,
    sortOrder: 0,
  });

  const create = useAnalyticsConfigMutation(
    (d: TeamDraft) => analyticsReportApi.createTeam(d),
    "Đã thêm team",
  );
  const update = useAnalyticsConfigMutation(
    ({ id, data }: { id: number; data: Partial<TeamDraft> }) =>
      analyticsReportApi.updateTeam(id, data),
    "Đã lưu team",
  );
  const remove = useAnalyticsConfigMutation(
    (id: number) => analyticsReportApi.deleteTeam(id),
    "Đã xoá team",
  );

  const save = () => {
    if (!draft.name.trim() || (editing === "new" && !draft.code.trim())) return;
    const done = { onSuccess: () => setEditing(null) };
    if (editing === "new") create.mutate(draft, done);
    else if (typeof editing === "number")
      update.mutate(
        {
          id: editing,
          data: {
            name: draft.name,
            isSale: draft.isSale,
            sortOrder: draft.sortOrder,
          },
        },
        done,
      );
  };

  const editRow = (isNew: boolean) => (
    <tr className="bg-[#F4FBFC]">
      <td className="p-2 w-32">
        {isNew ? (
          <input
            className={inputCls}
            value={draft.code}
            onChange={(e) => setDraft({ ...draft, code: e.target.value })}
            placeholder="vd: sale 6"
          />
        ) : (
          <span className="dt-mono">{draft.code}</span>
        )}
      </td>
      <td className="p-2">
        <input
          className={inputCls}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="vd: 6. Team mới"
        />
      </td>
      <td className="p-2 w-28">
        <input
          type="checkbox"
          checked={draft.isSale}
          onChange={(e) => setDraft({ ...draft, isSale: e.target.checked })}
        />
      </td>
      <td className="p-2 w-24">
        <input
          type="text"
          inputMode="numeric"
          className={inputCls}
          value={formatNumberInput(String(draft.sortOrder))}
          onChange={(e) =>
            setDraft({ ...draft, sortOrder: parseNumberInput(e.target.value) })
          }
        />
      </td>
      <td />
      <td className="p-2 text-right whitespace-nowrap">
        <button type="button" className={iconBtn} onClick={save} title="Lưu">
          <Check className="w-4 h-4 text-[var(--dt-primary)]" />
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={() => setEditing(null)}
          title="Huỷ">
          <X className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            setDraft({
              code: "",
              name: "",
              isSale: true,
              sortOrder: (teams.at(-1)?.sortOrder ?? 0) + 1,
            });
            setEditing("new");
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-[13px]">
          <Plus className="w-4 h-4" /> Thêm team
        </button>
      </div>
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
            <tr>
              <th className="p-2 w-32">Mã</th>
              <th className="p-2">Tên hiển thị</th>
              <th className="p-2 w-28">Tính là sale</th>
              <th className="p-2 w-24">Thứ tự</th>
              <th className="p-2 w-28">Nhân viên</th>
              <th className="p-2 w-24" />
            </tr>
          </thead>
          <tbody>
            {editing === "new" && editRow(true)}
            {teams.map((t: SaleTeam) =>
              editing === t.id ? (
                <Fragment key={t.id}>{editRow(false)}</Fragment>
              ) : (
                <tr key={t.id} className="border-t">
                  <td className="p-2 dt-mono">{t.code}</td>
                  <td className="p-2 font-medium">{t.name}</td>
                  <td className="p-2">{t.isSale ? "Có" : "Không"}</td>
                  <td className="p-2 dt-mono">{formatNumber(t.sortOrder)}</td>
                  <td className="p-2 dt-mono">
                    {formatNumber(t._count?.members ?? 0)}
                  </td>
                  <td className="p-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      className={iconBtn}
                      title="Sửa"
                      onClick={() => {
                        setDraft({
                          code: t.code,
                          name: t.name,
                          isSale: t.isSale,
                          sortOrder: t.sortOrder,
                        });
                        setEditing(t.id);
                      }}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      title="Xoá"
                      onClick={() =>
                        window.confirm(
                          `Xoá team "${t.name}"? Nhân viên trong team sẽ bị bỏ khỏi team.`,
                        ) && remove.mutate(t.id)
                      }>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Nhân viên theo team ───────────────────────────────────────────────────────
function MembersTab() {
  const [search, setSearch] = useState("");
  const { data: teams = [] } = useSaleTeams();
  const { data: members = [], isLoading } = useTeamMembers(search);
  const setMember = useAnalyticsConfigMutation(
    ({ userId, teamId }: { userId: number; teamId: number | null }) =>
      analyticsReportApi.setMember(userId, teamId),
    "Đã cập nhật team",
  );
  const teamOptions = teams.map((t) => ({
    value: String(t.id),
    label: t.isSale ? t.name : `${t.name} (không tính)`,
  }));

  return (
    <div className="space-y-2">
      <SearchBox
        value={search}
        onChange={setSearch}
        placeholder="Tìm tên / email nhân viên…"
      />
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
            <tr>
              <th className="p-2">Nhân viên</th>
              <th className="p-2">Email</th>
              <th className="p-2 w-64">Team</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={3} className="p-4 text-center text-gray-400">
                  Đang tải…
                </td>
              </tr>
            )}
            {members.map((m) => (
              <tr
                key={m.userId}
                className={`border-t ${m.isActive ? "" : "opacity-50"}`}>
                <td className="p-2 font-medium">
                  {m.name}
                  {!m.isActive && (
                    <span className="ml-1.5 text-[11px] text-gray-400">
                      (ngừng hoạt động)
                    </span>
                  )}
                </td>
                <td className="p-2 text-gray-500">{m.email}</td>
                <td className="p-2">
                  <FilterSearchableSelect
                    options={teamOptions}
                    value={m.teamId ? String(m.teamId) : ""}
                    onChange={(v) =>
                      setMember.mutate({
                        userId: m.userId,
                        teamId: v ? Number(v) : null,
                      })
                    }
                    placeholder="— Không thuộc team —"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Nhóm hàng 2026 ────────────────────────────────────────────────────────────
const GROUP_OPTIONS = [
  "Nhóm A",
  "Nhóm B",
  "Nhóm C",
  "Nhóm D",
  "Chưa Phân Loại",
].map((g) => ({ value: g, label: g }));

function ProductGroupsTab() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const limit = 50;
  const { data, isLoading } = useProductGroups({ search, page, limit });
  const [newCode, setNewCode] = useState("");
  const [newGroup, setNewGroup] = useState("Nhóm A");

  const create = useAnalyticsConfigMutation(
    (d: { productCode: string; groupName: string }) =>
      analyticsReportApi.createProductGroup(d),
    "Đã thêm mã hàng",
  );
  const update = useAnalyticsConfigMutation(
    ({ id, groupName }: { id: number; groupName: string }) =>
      analyticsReportApi.updateProductGroup(id, groupName),
    "Đã đổi nhóm",
  );
  const remove = useAnalyticsConfigMutation(
    (id: number) => analyticsReportApi.deleteProductGroup(id),
    "Đã xoá mã hàng",
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Tìm mã / tên hàng / nhóm…"
        />
        <div className="flex-1" />
        {/* inputCls có w-full → bọc khung rộng cố định để không giãn hết dòng. */}
        <div className="w-36">
          <input
            className={inputCls}
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Mã hàng"
          />
        </div>
        <div className="w-40">
          <FilterSearchableSelect
            options={GROUP_OPTIONS}
            value={newGroup}
            onChange={(v) => setNewGroup(v || "Nhóm A")}
            showClearOption={false}
          />
        </div>
        <button
          type="button"
          disabled={!newCode.trim() || create.isPending}
          onClick={() =>
            create.mutate(
              { productCode: newCode.trim(), groupName: newGroup },
              { onSuccess: () => setNewCode("") },
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-[13px] disabled:opacity-50">
          <Plus className="w-4 h-4" /> Thêm
        </button>
      </div>
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
            <tr>
              <th className="p-2 w-36">Mã hàng</th>
              <th className="p-2">Tên hàng</th>
              <th className="p-2 w-48">Nhóm 2026</th>
              <th className="p-2 w-12" />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={4} className="p-4 text-center text-gray-400">
                  Đang tải…
                </td>
              </tr>
            )}
            {data?.data.map((g: ProductGroupRow) => (
              <tr key={g.id} className="border-t">
                <td className="p-2 dt-mono">{g.productCode}</td>
                <td className="p-2">
                  {g.productName ?? (
                    <span className="text-gray-400">(không tìm thấy hàng)</span>
                  )}
                </td>
                <td className="p-2">
                  <FilterSearchableSelect
                    options={GROUP_OPTIONS}
                    value={g.groupName}
                    onChange={(v) =>
                      v &&
                      v !== g.groupName &&
                      update.mutate({ id: g.id, groupName: v })
                    }
                    showClearOption={false}
                    allowDeselect={false}
                  />
                </td>
                <td className="p-2 text-right">
                  <button
                    type="button"
                    className={iconBtn}
                    title="Xoá"
                    onClick={() =>
                      window.confirm(
                        `Xoá ${g.productCode} khỏi bảng nhóm hàng 2026?`,
                      ) && remove.mutate(g.id)
                    }>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePagination
        size="sm"
        page={page}
        total={data?.total ?? 0}
        limit={limit}
        unit="mã"
        onPageChange={setPage}
        hideOnSinglePage={false}
        framed={false}
      />
    </div>
  );
}

// ── Quy tắc nhóm hàng hiển thị (1.Boduo…) ────────────────────────────────────
// Thay cột tính DAX visual_product_group: xét từ trên xuống, khớp quy tắc đầu tiên thì dừng.
const VISUAL_OPTIONS = [...VISUAL_GROUPS, "Khác"].map((g) => ({
  value: g,
  label: g,
}));
const SCOPE_OPTIONS = [
  { value: "sale", label: "Chỉ báo cáo bán hàng" },
  { value: "purchasing", label: "Chỉ Thu Mua / Chuyển Kho" },
];
type RuleCond = "productType" | "origin" | "brand" | "category";
const COND_COLS: { key: RuleCond; label: string }[] = [
  { key: "productType", label: "Loại Hàng" },
  { key: "origin", label: "Nguồn Gốc" },
  { key: "brand", label: "Thương hiệu" },
  { key: "category", label: "Danh Mục" },
];
const emptyRule = (priority: number): VisualGroupRuleInput => ({
  priority,
  productCode: null,
  productType: null,
  origin: null,
  brand: null,
  category: null,
  nameContains: null,
  reportScope: null,
  visualGroup: VISUAL_OPTIONS[0].value,
});
const ANY = <span className="text-gray-300">bất kỳ</span>;

function VisualGroupRulesTab() {
  const { data: rules = [], isLoading } = useVisualGroupRules();
  const { data: opts } = useVisualGroupRuleOptions();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [draft, setDraft] = useState<VisualGroupRuleInput>(emptyRule(10));

  const create = useAnalyticsConfigMutation(
    (d: VisualGroupRuleInput) => analyticsReportApi.createVisualGroupRule(d),
    "Đã thêm quy tắc",
  );
  const update = useAnalyticsConfigMutation(
    ({ id, data }: { id: number; data: VisualGroupRuleInput }) =>
      analyticsReportApi.updateVisualGroupRule(id, data),
    "Đã lưu quy tắc",
  );
  const remove = useAnalyticsConfigMutation(
    (id: number) => analyticsReportApi.deleteVisualGroupRule(id),
    "Đã xoá quy tắc",
  );

  const startNew = () => {
    const maxPrio = rules.reduce((m, r) => Math.max(m, r.priority), 0);
    setDraft(emptyRule(maxPrio + 10));
    setEditing("new");
  };
  const startEdit = (r: VisualGroupRule) => {
    setDraft({
      priority: r.priority,
      productCode: r.productCode,
      productType: r.productType,
      origin: r.origin,
      brand: r.brand,
      category: r.category,
      nameContains: r.nameContains,
      reportScope: r.reportScope,
      visualGroup: r.visualGroup,
    });
    setEditing(r.id);
  };
  const save = () => {
    const done = { onSuccess: () => setEditing(null) };
    if (editing === "new") create.mutate(draft, done);
    else if (typeof editing === "number")
      update.mutate({ id: editing, data: draft }, done);
  };
  /** Lựa chọn của 1 điều kiện, luôn có giá trị đang chọn (kể cả khi không còn sản phẩm nào). */
  const condOptions = (k: RuleCond) => {
    const list = opts?.[k] ?? [];
    const cur = draft[k];
    const all =
      cur && !list.some((v) => v.toLowerCase() === cur.toLowerCase())
        ? [cur, ...list]
        : list;
    return all.map((v) => ({ value: v, label: v }));
  };
  const setText = (k: "productCode" | "nameContains", v: string) =>
    setDraft({ ...draft, [k]: v === "" ? null : v });

  const editRow = (
    <tr className="bg-[#F4FBFC] align-top">
      <td className="p-2 w-20">
        <input
          type="text"
          inputMode="numeric"
          className={inputCls}
          value={formatNumberInput(String(draft.priority))}
          onChange={(e) =>
            setDraft({ ...draft, priority: parseNumberInput(e.target.value) })
          }
        />
      </td>
      {COND_COLS.map((c) => (
        <td key={c.key} className="p-2">
          <AnalyticsSelect
            options={condOptions(c.key)}
            value={draft[c.key] ?? ""}
            onChange={(v) => setDraft({ ...draft, [c.key]: v || null })}
            clearLabel="(bất kỳ)"
            placeholder="(bất kỳ)"
            className="w-full min-w-[130px]"
          />
        </td>
      ))}
      <td className="p-2">
        <input
          className={`${inputCls} min-w-[90px]`}
          value={draft.nameContains ?? ""}
          onChange={(e) => setText("nameContains", e.target.value)}
          placeholder="(bất kỳ)"
        />
      </td>
      <td className="p-2">
        <input
          className={`${inputCls} min-w-[90px]`}
          value={draft.productCode ?? ""}
          onChange={(e) => setText("productCode", e.target.value)}
          placeholder="(bất kỳ)"
        />
      </td>
      <td className="p-2">
        <AnalyticsSelect
          options={SCOPE_OPTIONS}
          value={draft.reportScope ?? ""}
          onChange={(v) =>
            setDraft({
              ...draft,
              reportScope: (v || null) as VisualGroupRuleInput["reportScope"],
            })
          }
          clearLabel="Mọi báo cáo"
          placeholder="Mọi báo cáo"
          className="w-full min-w-[150px]"
        />
      </td>
      <td className="p-2">
        <AnalyticsSelect
          options={VISUAL_OPTIONS}
          value={draft.visualGroup}
          onChange={(v) =>
            setDraft({ ...draft, visualGroup: v || VISUAL_OPTIONS[0].value })
          }
          className="w-full min-w-[140px]"
        />
      </td>
      <td className="p-2 text-right whitespace-nowrap">
        <button
          type="button"
          className={iconBtn}
          onClick={save}
          disabled={create.isPending || update.isPending}
          title="Lưu">
          <Check className="w-4 h-4 text-[var(--dt-primary)]" />
        </button>
        <button
          type="button"
          className={iconBtn}
          onClick={() => setEditing(null)}
          title="Huỷ">
          <X className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1" />
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand text-white text-[13px]">
          <Plus className="w-4 h-4" /> Thêm quy tắc
        </button>
      </div>
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-gray-50 text-left text-[12px] text-gray-500">
            <tr>
              <th className="p-2 w-20">Thứ tự</th>
              {COND_COLS.map((c) => (
                <th key={c.key} className="p-2">
                  {c.label}
                </th>
              ))}
              <th className="p-2">Tên chứa</th>
              <th className="p-2">Mã hàng</th>
              <th className="p-2">Áp cho</th>
              <th className="p-2">→ Nhóm</th>
              <th className="p-2 w-24" />
            </tr>
          </thead>
          <tbody>
            {editing === "new" && editRow}
            {isLoading && (
              <tr>
                <td colSpan={10} className="p-4 text-center text-gray-400">
                  Đang tải…
                </td>
              </tr>
            )}
            {!isLoading && !rules.length && editing !== "new" && (
              <tr>
                <td colSpan={10} className="p-4 text-center text-gray-400">
                  Chưa có quy tắc nào — mọi sản phẩm đang vào nhóm “Khác”.
                  Backend tự nạp lại quy tắc gốc ở lần khởi động sau.
                </td>
              </tr>
            )}
            {rules.map((r) =>
              editing === r.id ? (
                <Fragment key={r.id}>{editRow}</Fragment>
              ) : (
                <tr key={r.id} className="border-t">
                  <td className="p-2 dt-mono">{formatNumber(r.priority)}</td>
                  {COND_COLS.map((c) => (
                    <td key={c.key} className="p-2">
                      {r[c.key] ?? ANY}
                    </td>
                  ))}
                  <td className="p-2">{r.nameContains ?? ANY}</td>
                  <td className="p-2">
                    {r.productCode ? (
                      <span title={r.productName ?? "(không tìm thấy hàng)"}>
                        <span className="dt-mono">{r.productCode}</span>
                      </span>
                    ) : (
                      ANY
                    )}
                  </td>
                  <td className="p-2 text-gray-600">
                    {SCOPE_OPTIONS.find((o) => o.value === r.reportScope)
                      ?.label ?? "Mọi báo cáo"}
                  </td>
                  <td className="p-2 font-medium">{r.visualGroup}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      className={iconBtn}
                      onClick={() => startEdit(r)}
                      title="Sửa">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      title="Xoá"
                      onClick={() =>
                        window.confirm(
                          `Xoá quy tắc thứ tự ${formatNumber(r.priority)} (→ ${r.visualGroup})?`,
                        ) && remove.mutate(r.id)
                      }>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
