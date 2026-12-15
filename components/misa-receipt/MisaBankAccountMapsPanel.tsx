"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import {
  useBankAccountMaps,
  useLinkPosBankAccount,
  useSyncMisaBankAccounts,
  useUpdateBankAccountMap,
} from "@/lib/hooks/useMisaReceipt";
import type {
  BankAccountMap,
  MisaBankAccount,
  PosBankAccountLink,
} from "@/lib/api/misa-receipt";
import { formatNumber } from "@/lib/utils";

const posLabel = (p: PosBankAccountLink, realNumber?: string) =>
  `${p.accountNumber !== realNumber ? "VA " : ""}${p.accountNumber}`;

function MapRow({
  map,
  misaOptions,
  misaById,
}: {
  map: BankAccountMap;
  misaOptions: { value: string; label: string }[];
  misaById: Map<string, MisaBankAccount>;
}) {
  // Nháp riêng từng dòng; dòng được dựng lại (key) khi dữ liệu đã lưu đổi.
  const [misaBankAccountId, setMisaBankAccountId] = useState(
    map.misaBankAccountId ?? ""
  );
  const [debitAccount, setDebitAccount] = useState(map.debitAccount ?? "");
  const update = useUpdateBankAccountMap();

  const dirty =
    misaBankAccountId !== (map.misaBankAccountId ?? "") ||
    debitAccount !== (map.debitAccount ?? "");
  const selected = misaBankAccountId ? misaById.get(misaBankAccountId) : null;
  const numberMismatch =
    !!selected?.bankAccountNumber &&
    selected.bankAccountNumber !== map.accountNumber;

  const save = () =>
    update.mutate({
      id: map.id,
      misaBankAccountId: misaBankAccountId || null,
      debitAccount: debitAccount.trim() || null,
    });

  return (
    <tr className="border-b last:border-b-0 align-middle">
      <td className="px-3 py-2.5 font-semibold whitespace-nowrap">
        {map.bankName ? `${map.bankName} · ` : ""}
        {map.accountNumber}
      </td>
      <td className="px-3 py-2.5">
        {map.posAccounts.length === 0 ? (
          <span className="text-xs text-gray-400">Chưa có</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {map.posAccounts.map((p) => (
              <span
                key={p.id}
                title={[p.bankName, p.accountHolder].filter(Boolean).join(" · ")}
                className="inline-block px-1.5 py-0.5 rounded-md bg-gray-100 text-gray-700 text-xs">
                {posLabel(p, map.accountNumber)}
              </span>
            ))}
          </div>
        )}
      </td>
      <td className="px-3 py-2.5 text-right whitespace-nowrap">
        {formatNumber(map.sepayCount)}
      </td>
      <td className="px-3 py-2.5 min-w-[240px]">
        {map.isVpsg ? (
          <span className="text-xs text-gray-400">Không áp dụng</span>
        ) : (
          <>
            <SearchableSelect
              options={misaOptions}
              value={misaBankAccountId}
              onChange={setMisaBankAccountId}
              placeholder="Chọn tài khoản MISA…"
              searchPlaceholder="Tìm số tài khoản, ngân hàng..."
              size="sm"
              clearable
            />
            {numberMismatch && (
              <div className="text-xs text-amber-700 mt-1">
                Khác số tài khoản thật, kiểm tra lại
              </div>
            )}
          </>
        )}
      </td>
      <td className="px-3 py-2.5 w-32">
        {map.isVpsg ? (
          <span className="text-xs text-gray-400">Không áp dụng</span>
        ) : (
          <input
            value={debitAccount}
            onChange={(e) => setDebitAccount(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            placeholder="VD: 1121x"
            aria-label={`TK Nợ cho ${map.bankName ?? ""} ${map.accountNumber}`}
            className="w-full border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
          />
        )}
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        {map.isVpsg ? (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
            Không đẩy (quỹ VPSG)
          </span>
        ) : map.configured ? (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
            Đã cấu hình
          </span>
        ) : (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-800">
            Chưa cấu hình
          </span>
        )}
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap text-right">
        {!map.isVpsg && dirty && (
          <div className="flex items-center justify-end gap-1.5">
            <button
              onClick={() => {
                setMisaBankAccountId(map.misaBankAccountId ?? "");
                setDebitAccount(map.debitAccount ?? "");
              }}
              disabled={update.isPending}
              className="px-2.5 py-1 border rounded-lg text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50">
              Huỷ
            </button>
            <button
              onClick={save}
              disabled={update.isPending}
              className="px-2.5 py-1 bg-brand text-white rounded-lg text-xs font-medium hover:bg-brand-dark flex items-center gap-1 disabled:opacity-50">
              {update.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
              Lưu
            </button>
          </div>
        )}
      </td>
    </tr>
  );
}

export function MisaBankAccountMapsPanel() {
  const { data, isLoading } = useBankAccountMaps();
  const syncAccounts = useSyncMisaBankAccounts();
  const linkPos = useLinkPosBankAccount();
  const [showLinks, setShowLinks] = useState(false);

  const maps = useMemo(() => data?.maps ?? [], [data]);
  const posAccounts = data?.posAccounts ?? [];
  const misaAccounts = useMemo(() => data?.misaBankAccounts ?? [], [data]);

  const misaById = useMemo(
    () => new Map(misaAccounts.map((a) => [a.bankAccountId, a])),
    [misaAccounts]
  );
  const misaOptions = useMemo(
    () =>
      misaAccounts.map((a) => ({
        value: a.bankAccountId,
        label: `${a.bankAccountNumber ?? "?"} · ${a.bankName ?? ""}${
          a.bankBranchName ? ` (${a.bankBranchName})` : ""
        }`,
      })),
    [misaAccounts]
  );
  const mapOptions = useMemo(
    () =>
      maps.map((m) => ({
        value: String(m.id),
        label: `${m.bankName ? `${m.bankName} · ` : ""}${m.accountNumber}`,
      })),
    [maps]
  );
  const mapById = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b bg-white flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm text-gray-500">Cài đặt › Misa AMIS</div>
          <h1 className="text-2xl font-bold mt-1">Tài khoản ngân hàng</h1>
          <p className="text-gray-600 mt-1 max-w-3xl text-sm">
            Mỗi dòng là một số tài khoản thật. Nối với tài khoản trong danh mục
            MISA và nhập TK Nợ cho dòng hạch toán (Nợ [TK Nợ] / Có 131). Tài
            khoản trên POS, kể cả tài khoản ảo, được nối vào số thật để phiếu
            nhập tay cũng dùng đúng cấu hình.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">
            {misaAccounts.length > 0
              ? `Danh mục MISA: ${formatNumber(misaAccounts.length)} tài khoản`
              : "Danh mục MISA: chưa có tài khoản"}
          </span>
          <button
            onClick={() => syncAccounts.mutate()}
            disabled={syncAccounts.isPending}
            className="px-3 py-1.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50">
            {syncAccounts.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Kéo danh mục từ MISA
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6 space-y-4">
        <div className="bg-white border rounded-lg overflow-x-auto">
          <table className="w-full min-w-[1040px] text-sm">
            <thead className="bg-gray-50 border-b">
              <tr className="text-left text-gray-700">
                <th className="px-3 py-3 font-medium">Tài khoản thật</th>
                <th className="px-3 py-3 font-medium">Tài khoản POS nối vào</th>
                <th className="px-3 py-3 font-medium text-right whitespace-nowrap">
                  Giao dịch SePay
                </th>
                <th className="px-3 py-3 font-medium">Tài khoản MISA</th>
                <th className="px-3 py-3 font-medium">TK Nợ</th>
                <th className="px-3 py-3 font-medium">Trạng thái</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Đang tải...
                  </td>
                </tr>
              ) : maps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    Chưa có tài khoản nào
                  </td>
                </tr>
              ) : (
                maps.map((m) => (
                  <MapRow
                    key={`${m.id}-${m.misaBankAccountId ?? ""}-${m.debitAccount ?? ""}`}
                    map={m}
                    misaOptions={misaOptions}
                    misaById={misaById}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="text-sm text-gray-500">
          Dòng vào tài khoản chưa cấu hình sẽ bị chặn với lý do &quot;Tài khoản
          ngân hàng chưa cấu hình MISA&quot; trên trang Sổ quỹ Misa.
        </p>

        {/* Đổi tài khoản POS nối vào số thật nào */}
        <div className="bg-white border rounded-lg">
          <button
            onClick={() => setShowLinks((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-800">
            <span>
              Nối tài khoản POS vào số thật ({formatNumber(posAccounts.length)}{" "}
              tài khoản POS)
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${showLinks ? "rotate-180" : ""}`}
            />
          </button>
          {showLinks && (
            <div className="border-t overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr className="text-left text-gray-700">
                    <th className="px-4 py-2.5 font-medium">Tài khoản POS</th>
                    <th className="px-4 py-2.5 font-medium">Chủ tài khoản</th>
                    <th className="px-4 py-2.5 font-medium w-[320px]">
                      Nối vào số thật
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {posAccounts.map((p) => {
                    const linked = p.misaBankAccountMapId
                      ? mapById.get(p.misaBankAccountMapId)
                      : undefined;
                    return (
                      <tr key={p.id} className="border-b last:border-b-0">
                        <td className="px-4 py-2.5">
                          <div className="font-medium">
                            {posLabel(p, linked?.accountNumber ?? p.accountNumber)}
                          </div>
                          <div className="text-xs text-gray-500">
                            {[p.bankCode, p.bankName].filter(Boolean).join(" · ")}
                            {p.vpsgCashFund ? " · Quỹ VPSG" : ""}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-gray-700">
                          {p.accountHolder || "-"}
                        </td>
                        <td className="px-4 py-2.5">
                          <SearchableSelect
                            options={mapOptions}
                            value={
                              p.misaBankAccountMapId
                                ? String(p.misaBankAccountMapId)
                                : ""
                            }
                            onChange={(v) =>
                              linkPos.mutate({
                                posBankAccountId: p.id,
                                mapId: v ? Number(v) : null,
                              })
                            }
                            placeholder="Chưa nối"
                            searchPlaceholder="Tìm số tài khoản..."
                            size="sm"
                            disabled={linkPos.isPending}
                            clearable
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
