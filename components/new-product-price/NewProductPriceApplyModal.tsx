"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, PackagePlus, X, XCircle } from "lucide-react";
import { LoadingButton } from "@/components/ui/LoadingButton";
import {
  useNppActions,
  useNppApplyPreview,
} from "@/lib/hooks/useNewProductPrice";
import { fmtMoney } from "@/lib/new-product-price/constants";
import { formatNumber } from "@/lib/utils";
import type {
  NppDuplicateProduct,
  NppTicketDetail,
} from "@/lib/types/new-product-price";
import { CodeLink } from "@/components/shared/CodeLink";
import { NppExistingProductInput } from "./NppExistingProductInput";
import { NppLinkCompare } from "./NppLinkCompare";

const REASON_LABEL: Record<NppDuplicateProduct["reasons"][number], string> = {
  MISA: "Trùng mã Misa",
  NAME: "Trùng tên",
  SIMILAR: "Tên gần giống",
};

/**
 * Xem trước + áp dụng ở bước Phòng Dữ Liệu:
 * - Tạo sản phẩm mới (hàng hóa, giá vốn theo chi nhánh, giá vào bảng giá); hoặc
 * - Cập nhật sản phẩm đã được tạo trước: so sánh cũ → mới, chỉ ghi mục được tick.
 */
export function NewProductPriceApplyModal({
  ticket,
  onClose,
}: {
  ticket: NppTicketDetail;
  onClose: () => void;
}) {
  // Mã khai sẵn trên phiếu (chỉ đổi / xóa ở "Chuẩn hóa thông tin")
  const savedCode = ticket.productId ? null : ticket.productCode;
  const [pickedCode, setPickedCode] = useState<string | null>(null);
  const code = savedCode ?? pickedCode;
  const [createNew, setCreateNew] = useState(false);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const { data: preview, isLoading, error } = useNppApplyPreview(
    ticket.id,
    true,
    code ?? undefined,
  );
  const { apply } = useNppActions(ticket.id);
  const link = preview?.link ?? null;
  const duplicates = preview?.duplicates ?? [];
  const mustChoose = duplicates.some((d) => d.blocking);
  const isOn = (f: { key: string; defaultOn: boolean }) =>
    ticks[f.key] ?? f.defaultOn;
  const onCount = link?.fields.filter(isOn).length ?? 0;
  const pick = (c: string | null) => {
    setPickedCode(c);
    setTicks({});
    setCreateNew(false);
  };
  const submit = () =>
    apply.mutate(
      link
        ? {
            productCode: link.code,
            fields: link.fields.filter(isOn).map((f) => f.key),
          }
        : mustChoose
          ? { createNew, seenDuplicateIds: duplicates.map((d) => d.id) }
          : {},
      { onSuccess: onClose },
    );
  const errors = preview?.issues.filter((i) => i.severity === "error") ?? [];
  const warnings =
    preview?.issues.filter((i) => i.severity === "warning") ?? [];
  const p = preview?.plan;

  const rows: [string, string][] = p
    ? [
        ["Mã hàng", p.product.code ?? "Tự sinh"],
        ["Tên hàng", p.product.name],
        ["Loại hàng", p.product.parentName ?? "—"],
        ["Nguồn gốc", p.product.middleName ?? "—"],
        ["Danh mục", p.product.childName ?? "—"],
        ["Thương hiệu", p.product.tradeMarkName ?? "—"],
        ["Đơn vị tính", p.product.unit ?? "—"],
        [
          "Khối lượng",
          p.product.weight !== null
            ? `${formatNumber(p.product.weight)} g`
            : "—",
        ],
        [
          "Định lượng đóng gói",
          p.product.conversionValue
            ? `1 thùng = ${formatNumber(p.product.conversionValue)} ${p.product.unit ?? ""}`.trim()
            : "—",
        ],
        ["Bán trực tiếp", p.product.isDirectSale ? "Có" : "Không"],
        ["Bảng giá chung", fmtMoney(p.product.basePrice)],
        [
          "Liên kết Misa",
          p.product.misaCode
            ? [p.product.misaCode, p.product.misaName, p.product.misaUnit]
                .filter(Boolean)
                .join(" · ")
            : "—",
        ],
        [
          "Ảnh / tài liệu",
          `${p.product.imageCount} ảnh · ${p.product.documentCount} tài liệu`,
        ],
      ]
    : [];

  return createPortal(
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}>
      <div
        className="bg-white rounded-lg w-full max-w-3xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <PackagePlus className="w-5 h-5 text-brand" />
            {code ? "Cập nhật sản phẩm đã có" : "Áp dụng tạo sản phẩm mới"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-5 space-y-4 text-sm">
          {error && !preview ? (
            <p className="text-red-600">{(error as Error).message}</p>
          ) : isLoading || !p ? (
            <p className="text-gray-500">
              <Loader2 className="inline h-4 w-4 animate-spin" /> Đang kiểm tra
              dữ liệu…
            </p>
          ) : (
            <>
              {preview.alreadyCreated && (
                <p className="rounded-lg bg-brand-soft px-3 py-2 text-brand-dark">
                  Sản phẩm {p.product.code} đã được tạo ở lần áp dụng trước —
                  lần này chỉ cập nhật giá vốn, bảng giá và đóng phiếu.
                </p>
              )}
              {errors.length > 0 && (
                <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">
                  <p className="mb-1 font-medium">
                    Cần xử lý trước khi áp dụng:
                  </p>
                  <ul className="space-y-0.5">
                    {errors.map((i) => (
                      <li key={i.message} className="flex items-start gap-1.5">
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{" "}
                        {i.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {warnings.length > 0 && (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-700">
                  <ul className="space-y-0.5">
                    {warnings.map((i) => (
                      <li key={i.message} className="flex items-start gap-1.5">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{" "}
                        {i.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {!preview.alreadyCreated && (
                <ExistingProductPicker
                  duplicates={duplicates}
                  code={code}
                  locked={!!savedCode}
                  createNew={createNew}
                  onPick={pick}
                  onCreateNew={setCreateNew}
                />
              )}
              {link && (
                <div>
                  <h4 className="font-medium text-gray-800">
                    Cập nhật <CodeLink entity="product" code={link.code} /> ·{" "}
                    {link.name}
                  </h4>
                  <p className="mb-2 mt-0.5 text-xs text-gray-500">
                    Chỉ mục được tick mới ghi đè. Mã hàng, tồn kho và các trường
                    phiếu không có đều giữ nguyên.
                  </p>
                  <NppLinkCompare
                    fields={link.fields}
                    isOn={isOn}
                    onToggle={(key, on) =>
                      setTicks((t) => ({ ...t, [key]: on }))
                    }
                    onToggleAll={(on) =>
                      setTicks(
                        Object.fromEntries(link.fields.map((f) => [f.key, on])),
                      )
                    }
                  />
                </div>
              )}
              {!code && (
                <>
              <div>
                <h4 className="mb-2 font-medium text-gray-800">Hàng hóa</h4>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 md:grid-cols-3">
                  {rows.map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-xs text-gray-500">{k}</dt>
                      <dd className="font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <h4 className="mb-2 font-medium text-gray-800">
                  Nhà máy sản xuất
                </h4>
                {p.factory ? (
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 md:grid-cols-3">
                    {(
                      [
                        [
                          "Nhà máy chính",
                          [
                            p.factory.name,
                            p.factory.code && `(${p.factory.code})`,
                          ]
                            .filter(Boolean)
                            .join(" "),
                        ],
                        ["Nhà cung cấp", p.factory.supplierName ?? "—"],
                        [
                          "Giá tham chiếu",
                          p.factory.referencePrice !== null
                            ? `${formatNumber(p.factory.referencePrice)} ${p.factory.currency}`
                            : "—",
                        ],
                        [
                          "Tỉ giá VND",
                          p.factory.exchangeRate !== null
                            ? formatNumber(p.factory.exchangeRate, "en-US", {
                                max: 4,
                              })
                            : "—",
                        ],
                        [
                          "MOQ",
                          p.factory.moqValue !== null
                            ? `${formatNumber(p.factory.moqValue)} thùng`
                            : "—",
                        ],
                      ] as [string, string][]
                    ).map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-xs text-gray-500">{k}</dt>
                        <dd className="font-medium">{v}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-gray-400">Không gắn nhà máy</p>
                )}
              </div>
              <div>
                <h4 className="mb-2 font-medium text-gray-800">
                  Giá vốn theo chi nhánh
                </h4>
                <ul className="space-y-1">
                  {p.costs.map((c) => (
                    <li key={c.group}>
                      <span className="font-medium">{c.label}:</span>{" "}
                      {fmtMoney(c.cost)}{" "}
                      <span className="text-gray-500">
                        →{" "}
                        {c.branches.length
                          ? c.branches.map((b) => b.name).join(", ")
                          : "chưa cấu hình chi nhánh"}
                      </span>
                    </li>
                  ))}
                  <li className="text-gray-500">
                    Chi nhánh khác: {fmtMoney(p.otherBranchesCost)} (giá vốn Hà
                    Nội)
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="mb-2 font-medium text-gray-800">
                  Giá bán vào bảng giá
                </h4>
                {p.prices.length === 0 ? (
                  <p className="text-gray-400">
                    Không có giá bán nào để áp dụng
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {p.prices.map((x) => (
                      <li key={x.key}>
                        <span className="font-medium">{x.label}:</span>{" "}
                        {fmtMoney(x.price)}{" "}
                        <span className="text-gray-500">
                          → {x.priceBookName}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
                </>
              )}
            </>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t">
          <button
            onClick={onClose}
            className="px-3 py-1.5 border rounded-lg hover:bg-gray-50 text-sm font-medium text-gray-600">
            Đóng
          </button>
          <LoadingButton
            loading={apply.isPending}
            disabled={
              !preview?.ok ||
              (!!code && !link) ||
              (!link && mustChoose && !createNew)
            }
            onClick={submit}
            className="px-3 py-1.5 bg-brand text-white rounded-lg hover:bg-brand-dark text-sm font-medium disabled:opacity-50">
            {link
              ? `Cập nhật ${link.code} (${onCount} mục)`
              : "Áp dụng tạo sản phẩm mới"}
          </LoadingButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Sản phẩm nghi trùng + ô dán mã: chọn cập nhật sản phẩm đã có hay vẫn tạo mới. */
function ExistingProductPicker({
  duplicates,
  code,
  locked,
  createNew,
  onPick,
  onCreateNew,
}: {
  duplicates: NppDuplicateProduct[];
  code: string | null;
  locked: boolean;
  createNew: boolean;
  onPick: (code: string | null) => void;
  onCreateNew: (v: boolean) => void;
}) {
  if (locked) {
    return (
      <p className="rounded-lg bg-brand-soft px-3 py-2 text-brand-dark">
        Phiếu đã khai mã sản phẩm {code}. Muốn đổi hoặc tạo mới thì sửa ở “Chuẩn
        hóa thông tin”.
      </p>
    );
  }
  const blocking = duplicates.some((d) => d.blocking);
  return (
    <div
      className={`rounded-lg border px-3 py-3 space-y-3 ${blocking ? "border-amber-300 bg-amber-50" : "border-gray-200"}`}>
      {duplicates.length > 0 && (
        <div>
          <p
            className={`font-medium ${blocking ? "text-amber-700" : "text-gray-800"}`}>
            {blocking
              ? "Sản phẩm này có thể đã được tạo — bắt buộc chọn trước khi áp dụng"
              : "Có thể là sản phẩm đã có (gợi ý)"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {duplicates.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2">
                <span className="min-w-0">
                  <CodeLink entity="product" code={d.code} /> · {d.name}
                  {d.unit && <span className="text-gray-500"> ({d.unit})</span>}
                  <span className="block text-xs text-gray-500">
                    {d.reasons.map((r) => REASON_LABEL[r]).join(" · ")}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onPick(d.code)}
                  className="shrink-0 px-3 py-1.5 border border-brand text-brand rounded-lg hover:bg-brand-soft text-sm font-medium">
                  Cập nhật sản phẩm này
                </button>
              </li>
            ))}
          </ul>
          {blocking && (
            <label className="mt-2 flex items-center gap-2 text-gray-700">
              <input
                type="checkbox"
                checked={createNew}
                onChange={(e) => onCreateNew(e.target.checked)}
                className="accent-brand"
              />
              Không phải các sản phẩm trên, vẫn tạo sản phẩm mới
            </label>
          )}
        </div>
      )}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Mã sản phẩm đã có
        </label>
        <NppExistingProductInput value={code} onChange={onPick} />
      </div>
    </div>
  );
}
