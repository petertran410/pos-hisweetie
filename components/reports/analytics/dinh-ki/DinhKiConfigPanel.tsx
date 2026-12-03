"use client";

// Cấu hình của báo cáo Hằng Tuần: nhân viên + nhóm "Người Bán" (thay bảng "Enter data"
// của Power BI). Gắn vào trang Phân tích › Cấu hình, tab Hằng Tuần. Quyền: reports:analytics_config.
// (Chỉ tiêu nhóm hàng / vị mứt của báo cáo Định Kì cũ đã bỏ khi gộp Định Kì vào Kinh Doanh.)

import { useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { dinhKiApi, type DkWeeklySeller } from "@/lib/api/analytics-dinh-ki";
import { useDkWeeklySellers } from "@/lib/hooks/useAnalyticsDinhKi";
import { useAnalyticsConfigMutation } from "@/lib/hooks/useAnalyticsReports";
import { formatNumberInput, parseNumberInput } from "@/lib/utils";

const SELLERS_HINT =
  "Chỉ nhân viên có nhóm “Người Bán” mới được tính trong báo cáo Hằng Tuần. Để trống nhóm = không tính. Thứ tự nhỏ hơn hiện trước. Khi đã khai Quy tắc tính KPI (tab KPI Sale), danh sách này chỉ còn dùng cho hoá đơn trước 01/11/2026.";

const inputCls =
  "w-full border rounded-lg px-2.5 py-1.5 text-[13px] outline-none focus:border-[var(--dt-primary)]";
const iconBtn =
  "p-1.5 rounded-md hover:bg-gray-100 text-gray-500 disabled:opacity-40";
const thCls =
  "px-2.5 py-2 text-left font-semibold text-[12px] whitespace-nowrap border-b";

export function DinhKiConfigPanel() {
  return (
    <div className="dt-panel">
      <div className="p-4 space-y-3">
        <p className="text-[12.5px]" style={{ color: "var(--dt-text-muted)" }}>
          {SELLERS_HINT}
        </p>
        <SellersTab />
      </div>
    </div>
  );
}

function SellersTab() {
  const { data: rows = [], isLoading } = useDkWeeklySellers();
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState({ sellerGroup: "", sortOrder: 0 });
  const save = useAnalyticsConfigMutation(
    ({
      userId,
      d,
    }: {
      userId: number;
      d: { sellerGroup: string; sortOrder: number };
    }) => dinhKiApi.setWeeklySeller(userId, d),
    "Đã lưu người bán",
  );
  const remove = useAnalyticsConfigMutation(
    (userId: number) => dinhKiApi.removeWeeklySeller(userId),
    "Đã bỏ khỏi báo cáo Hằng Tuần",
  );
  const groups = [
    ...new Set(rows.map((r) => r.sellerGroup).filter(Boolean)),
  ] as string[];
  const submit = (r: DkWeeklySeller) => {
    if (!draft.sellerGroup.trim()) remove.mutate(r.userId);
    else save.mutate({ userId: r.userId, d: draft });
    setEditing(null);
  };

  return (
    <div
      className="border rounded-lg overflow-auto max-h-[560px]"
      style={{ borderColor: "var(--dt-border)" }}>
      <datalist id="dk-seller-groups">
        {groups.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <table className="w-full text-[12.5px] border-collapse">
        <thead className="sticky top-0" style={{ background: "#F3F8F9" }}>
          <tr>
            {["Nhân viên", "Team sale", "Người Bán (nhóm)", "Thứ tự", ""].map(
              (h, i) => (
                <th
                  key={i}
                  className={thCls}
                  style={{ borderColor: "var(--dt-border)" }}>
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {!isLoading && rows.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className="p-6 text-center"
                style={{ color: "var(--dt-text-muted)" }}>
                Không có dữ liệu
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr
              key={r.userId}
              className="border-b"
              style={{
                borderColor: "var(--dt-border)",
                opacity: r.sellerGroup ? 1 : 0.6,
              }}>
              <td className="px-2.5 py-1.5">
                <div className="font-medium">{r.name}</div>
                <div
                  className="text-[11.5px]"
                  style={{ color: "var(--dt-text-muted)" }}>
                  {r.email}
                </div>
              </td>
              <td className="px-2.5 py-1.5">{r.teamName ?? "—"}</td>
              {editing === r.userId ? (
                <>
                  <td className="px-2 py-1.5">
                    <input
                      className={inputCls}
                      list="dk-seller-groups"
                      value={draft.sellerGroup}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, sellerGroup: e.target.value }))
                      }
                      placeholder="Để trống = không tính"
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      className={`${inputCls} max-w-[80px]`}
                      value={formatNumberInput(String(draft.sortOrder))}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          sortOrder: parseNumberInput(e.target.value),
                        }))
                      }
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex gap-1 justify-end">
                      <button
                        type="button"
                        className={iconBtn}
                        onClick={() => submit(r)}>
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        className={iconBtn}
                        onClick={() => setEditing(null)}>
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </>
              ) : (
                <>
                  <td className="px-2.5 py-1.5">
                    {r.sellerGroup ?? "Không tính"}
                  </td>
                  <td className="px-2.5 py-1.5 dt-mono">
                    {r.sortOrder ?? "—"}
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex gap-1 justify-end">
                      <button
                        type="button"
                        className={iconBtn}
                        onClick={() => {
                          setDraft({
                            sellerGroup: r.sellerGroup ?? "",
                            sortOrder: r.sortOrder ?? 0,
                          });
                          setEditing(r.userId);
                        }}>
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
