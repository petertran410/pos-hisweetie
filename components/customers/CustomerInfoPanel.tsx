"use client";

// Phần "Thông tin" của khách hàng — dùng chung cho dòng chi tiết ở trang
// Khách hàng và modal khách ở trang Bán hàng, để 2 nơi luôn giống nhau.
// Sửa khách luôn đi qua CustomerForm (nút onEdit); riêng ghi chú sửa nhanh tại chỗ.

import { useEffect, useState } from "react";
import {
  Loader2,
  Mail,
  MapPin,
  Phone,
  Receipt,
  Star,
  StickyNote,
  Truck,
} from "lucide-react";
import { DEBT_FORM_LABELS, describeDebtRule } from "@/lib/api/debt-tracking";
import { useUpdateCustomerComments } from "@/lib/hooks/useCustomers";
import { useCan } from "@/lib/hooks/useCan";
import type { Customer } from "@/lib/types/customer";
import { InfoCard, InfoItem } from "./CustomerTabUI";

interface CustomerInfoPanelProps {
  customer: Customer;
  /** Mở CustomerForm để sửa — không truyền thì ẩn nút "Bổ sung". */
  onEdit?: () => void;
  /** Chuyển sang tab Địa chỉ — không truyền thì ẩn link "Xem tất cả". */
  onViewAddresses?: () => void;
}

export function CustomerInfoPanel({
  customer,
  onEdit,
  onViewAddresses,
}: CustomerInfoPanelProps) {
  const canUpdateCustomer = useCan("customers", "update");
  const canViewDebt = useCan("customers", "view_debt");

  // ─── Ghi chú sửa trực tiếp ───
  // Sửa được khi có quyền sửa khách hàng HOẶC quyền riêng sửa ghi chú.
  const canUpdateComments = useCan("customers", "update_comments");
  const canEditComments = canUpdateCustomer || canUpdateComments;
  const updateComments = useUpdateCustomerComments();
  const [comments, setComments] = useState(customer.comments ?? "");
  useEffect(() => {
    setComments(customer.comments ?? "");
  }, [customer.id, customer.comments]);
  const handleSaveComments = () => {
    if (updateComments.isPending) return;
    updateComments.mutate({ id: customer.id, comments: comments.trim() });
  };
  const commentsDirty = comments.trim() !== (customer.comments ?? "").trim();
  // Ô ghi chú cao theo nội dung (ước lượng 70 ký tự/dòng), từ 5 tới 7 dòng để
  // không kéo lệch thẻ bên cạnh; bấm vào mới nở ra cho ghi chú dài.
  const [commentsFocused, setCommentsFocused] = useState(false);
  const commentLines = comments
    .split("\n")
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 70)), 0);
  const commentRows = Math.min(
    Math.max(commentLines, 5),
    commentsFocused ? 14 : 7
  );

  const groups: string[] =
    customer.customerGroupDetails
      ?.map((d: any) => d.customerGroup?.name)
      .filter(Boolean) || [];

  const isOrg = Number(customer.type) === 1;
  const debtForm = customer.debtPolicy?.debtForm;
  const debtRule = describeDebtRule(customer.debtPolicy);

  const addresses = customer.addresses ?? [];
  const defaultAddress =
    addresses.find((a: any) => a.isDefault) || addresses[0];
  const defaultAddressLine = defaultAddress
    ? [
        defaultAddress.address,
        defaultAddress.newWardName || defaultAddress.wardName,
        defaultAddress.newCityName || defaultAddress.cityName,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  // Thông tin xuất hóa đơn — chỉ hiện trường có dữ liệu, nhãn theo loại khách
  const invoiceItems = (
    isOrg
      ? [
          { label: "Tên công ty", value: customer.organization },
          { label: "Mã số thuế", value: customer.taxCode },
          { label: "Địa chỉ", value: customer.invoiceAddress, wide: true },
          { label: "Email", value: customer.invoiceEmail },
          { label: "Số điện thoại", value: customer.invoicePhone },
          { label: "Tên người mua", value: customer.invoiceBuyerName },
          { label: "Mã ĐVQHNS", value: customer.invoiceDvqhnsCode },
        ]
      : [
          { label: "Tên người mua", value: customer.invoiceBuyerName },
          { label: "Mã số thuế", value: customer.taxCode },
          { label: "Địa chỉ", value: customer.invoiceAddress, wide: true },
          { label: "Email", value: customer.invoiceEmail },
          { label: "Số điện thoại", value: customer.invoicePhone },
          { label: "Số CCCD/CMND", value: customer.invoiceCccdCmnd },
          { label: "Số hộ chiếu", value: customer.invoiceBankAccount },
        ]
  ).filter((i) => i.value && String(i.value).trim());

  // Số cột theo bề rộng thẻ (không theo màn hình) vì phần này còn nằm trong
  // modal ở trang Bán hàng.
  const fieldGrid =
    "grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-6 gap-y-3";

  // Lưới 2×2, thẻ cùng hàng cao bằng nhau. Hàng trên: khách là ai, xuất hóa đơn
  // cho ai. Hàng dưới: giao ở đâu, cần lưu ý gì.
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* ── Liên hệ & phân loại ── */}
      <InfoCard title="Liên hệ & phân loại" className="min-w-0">
        <dl className={fieldGrid}>
          <InfoItem
            icon={Phone}
            label="Điện thoại"
            value={customer.contactNumber}
          />
          <InfoItem label="SĐT phụ" value={customer.phone} />
          <InfoItem icon={Mail} label="Email" value={customer.email} />
          {canViewDebt && (
            <>
              <InfoItem
                label="Hình thức công nợ"
                value={debtForm ? DEBT_FORM_LABELS[debtForm] : undefined}
              />
              <InfoItem
                label="Quy tắc công nợ"
                value={
                  debtRule.unset ? (
                    <span className="text-gray-400">{debtRule.label}</span>
                  ) : (
                    <>
                      {debtRule.label}
                      {debtRule.detail && (
                        <span className="text-gray-500">
                          {" "}
                          · {debtRule.detail}
                        </span>
                      )}
                    </>
                  )
                }
              />
            </>
          )}
          {customer.misaEmployeeName && (
            <InfoItem
              label="NV phụ trách (Misa)"
              value={customer.misaEmployeeName}
            />
          )}
          <InfoItem
            label="Nhóm khách hàng"
            // Từ 3 nhóm trở lên mới cần cả hàng
            className={groups.length > 2 ? "col-span-full" : ""}
            value={
              groups.length > 0 ? (
                <span className="flex flex-wrap gap-1.5">
                  {groups.map((g) => (
                    <span
                      key={g}
                      className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand-dark">
                      {g}
                    </span>
                  ))}
                </span>
              ) : undefined
            }
          />
        </dl>
      </InfoCard>

      {/* ── Thông tin xuất hóa đơn ── */}
      <InfoCard
        title="Thông tin xuất hóa đơn"
        className="flex min-w-0 flex-col">
        {invoiceItems.length > 0 ? (
          <dl className={`${fieldGrid} grid-flow-row-dense`}>
            {invoiceItems.map((item) => (
              <InfoItem
                key={item.label}
                label={item.label}
                value={item.value}
                className={item.wide ? "col-span-full lg:col-span-2" : ""}
              />
            ))}
          </dl>
        ) : (
          <div className="flex flex-1 items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-gray-400">
              <Receipt className="h-4 w-4" />
              Chưa có thông tin xuất hóa đơn
            </p>
            {canUpdateCustomer && onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="text-xs font-medium text-brand hover:underline">
                Bổ sung
              </button>
            )}
          </div>
        )}
      </InfoCard>

      {/* ── Giao hàng: địa chỉ mặc định + chành xe ── */}
      <InfoCard
        title="Giao hàng"
        className="flex min-w-0 flex-col"
        action={
          addresses.length > 0 &&
          onViewAddresses && (
            <button
              type="button"
              onClick={onViewAddresses}
              className="text-xs font-medium text-brand hover:underline">
              Xem tất cả địa chỉ ({addresses.length})
            </button>
          )
        }>
        {/* Thẻ rộng: 2 phần cạnh nhau, hẹp: xếp chồng. Viền trái/trên của phần
            nằm ngoài cùng bị đẩy ra ngoài và cắt đi, chỉ còn vạch ngăn ở giữa. */}
        <div className="overflow-hidden">
          <div className="-ml-4 -mt-3 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-x-4 gap-y-3">
            <div className="min-w-0 border-l border-t pl-4 pt-3">
              <p className="mb-1.5 text-xs text-gray-500">Địa chỉ</p>
              {defaultAddress ? (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  <div className="min-w-0 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-gray-900">
                        {defaultAddress.label ||
                          defaultAddress.receiver ||
                          "Địa chỉ mặc định"}
                      </span>
                      {defaultAddress.isDefault && (
                        <span className="rounded bg-brand px-1.5 py-0.5 text-[11px] font-medium text-white">
                          Mặc định
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-gray-700">
                      {defaultAddressLine || (
                        <span className="italic text-gray-400">
                          Chưa có địa chỉ chi tiết
                        </span>
                      )}
                    </p>
                    {(defaultAddress.receiver ||
                      defaultAddress.contactNumber) && (
                      <p className="mt-0.5 text-xs text-gray-500">
                        {[defaultAddress.receiver, defaultAddress.contactNumber]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-400">
                  Chưa có địa chỉ giao hàng
                </p>
              )}
            </div>

            {/* ★ = chành mặc định khi lập đơn / hoá đơn */}
            {customer.carrierLinks && (
              <div className="min-w-0 border-l border-t pl-4 pt-3">
                <p className="mb-1.5 text-xs text-gray-500">Chành xe</p>
                {customer.carrierLinks.length ? (
                  <ul className="space-y-1.5">
                    {customer.carrierLinks.map(({ carrier, isDefault }) => (
                      <li
                        key={carrier.id}
                        className="flex items-start gap-2 text-sm">
                        <Star
                          className={`mt-0.5 h-4 w-4 shrink-0 ${isDefault ? "text-amber-500" : "text-gray-300"}`}
                          fill={isDefault ? "currentColor" : "none"}
                          aria-label={isDefault ? "Chành mặc định" : undefined}
                        />
                        <span className="min-w-0 text-gray-700">
                          <span className="font-medium text-gray-900">
                            {carrier.code} · {carrier.name}
                          </span>
                          {carrier.destinationArea && (
                            <span className="text-gray-500">
                              {" "}
                              → {carrier.destinationArea}
                            </span>
                          )}
                          {(carrier.yard || carrier.pickupAddress) && (
                            <span className="block text-xs text-gray-500">
                              {[carrier.yard, carrier.pickupAddress]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm text-gray-400">
                      <Truck className="h-4 w-4" />
                      Chưa gắn chành
                    </p>
                    {canUpdateCustomer && onEdit && (
                      <button
                        type="button"
                        onClick={onEdit}
                        className="text-xs font-medium text-brand hover:underline">
                        Bổ sung
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </InfoCard>

      {/* ── Ghi chú ── */}
      <InfoCard
        title="Ghi chú"
        className="flex min-w-0 flex-col"
        action={
          canEditComments && (
            <div className="flex items-center gap-2">
              <span
                title="Ctrl + Enter để lưu"
                className="text-[11px] tabular-nums text-gray-400">
                {comments.length}/1000
              </span>
              <button
                type="button"
                onClick={handleSaveComments}
                disabled={!commentsDirty || updateComments.isPending}
                className="-my-1.5 inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand px-3 text-xs font-medium text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-40">
                {updateComments.isPending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                {updateComments.isPending ? "Đang lưu..." : "Lưu ghi chú"}
              </button>
            </div>
          )
        }>
        {canEditComments ? (
          <textarea
            id={`customer-comments-${customer.id}`}
            aria-label="Ghi chú khách hàng"
            value={comments}
            onChange={(e) => setComments(e.target.value.slice(0, 1000))}
            onKeyDown={(e) => {
              // Ctrl/Cmd + Enter để lưu nhanh
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleSaveComments();
              }
            }}
            onFocus={() => setCommentsFocused(true)}
            onBlur={() => setCommentsFocused(false)}
            maxLength={1000}
            rows={commentRows}
            placeholder="Nhập ghi chú về khách hàng... (Ctrl + Enter để lưu)"
            className="w-full flex-auto resize-none rounded-lg border bg-white px-3 py-2 text-sm leading-relaxed text-gray-900 placeholder:text-gray-400 transition-colors focus:border-brand focus:shadow-[0_0_0_3px_var(--dt-color-primary-ring)] focus:outline-none"
          />
        ) : customer.comments ? (
          <p className="max-h-[180px] overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-gray-700">
            {customer.comments}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-gray-400">
            <StickyNote className="h-4 w-4" />
            Chưa có ghi chú
          </p>
        )}
      </InfoCard>
    </div>
  );
}
