"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useSearchCustomers } from "@/lib/hooks/useCustomers";
import type { CustomerSearchResult } from "@/lib/types/customer";

/** Key trùng tên param của GET /orders (OrderQueryDto). */
export interface OrderAdvancedSearch {
  orderCodeSearch: string;
  productSearch: string;
  deliveryCodeSearch: string;
  invoiceCodeSearch: string;
  descriptionSearch: string;
  productNoteSearch: string;
}

export const EMPTY_ORDER_ADVANCED_SEARCH: OrderAdvancedSearch = {
  orderCodeSearch: "",
  productSearch: "",
  deliveryCodeSearch: "",
  invoiceCodeSearch: "",
  descriptionSearch: "",
  productNoteSearch: "",
};

const INPUT_CLASS =
  "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand";

const BASIC_FIELDS: { key: keyof OrderAdvancedSearch; placeholder: string }[] =
  [
    { key: "orderCodeSearch", placeholder: "Theo mã đặt hàng" },
    { key: "productSearch", placeholder: "Theo mã, tên hàng" },
  ];

const EXPANDED_FIELDS: {
  key: keyof OrderAdvancedSearch;
  placeholder: string;
}[] = [
  { key: "deliveryCodeSearch", placeholder: "Theo mã vận đơn" },
  { key: "invoiceCodeSearch", placeholder: "Theo mã hóa đơn" },
  { key: "descriptionSearch", placeholder: "Theo ghi chú" },
  { key: "productNoteSearch", placeholder: "Theo ghi chú hàng hóa" },
];

interface OrdersAdvancedSearchProps {
  value: OrderAdvancedSearch;
  onApply: (value: OrderAdvancedSearch) => void;
  selectedCustomer: CustomerSearchResult | null;
  onSelectCustomer: (customer: CustomerSearchResult | null) => void;
  /** Ô tìm kiếm chính, đặt ngay trước nút "Tìm kiếm nâng cao". */
  children: ReactNode;
}

/** Ô tìm kiếm + nút "Tìm kiếm nâng cao" của trang Đặt hàng (mẫu: InvoicesTable). */
export function OrdersAdvancedSearch({
  value,
  onApply,
  selectedCustomer,
  onSelectCustomer,
  children,
}: OrdersAdvancedSearchProps) {
  const [open, setOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [temp, setTemp] = useState(value);
  const rootRef = useRef<HTMLDivElement>(null);

  // ── Khách hàng: autocomplete theo tên, chọn 1 khách → lọc ngay ──
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerQueryDebounced, setCustomerQueryDebounced] = useState("");
  const [showCustomerDrop, setShowCustomerDrop] = useState(false);
  const [customerHighlight, setCustomerHighlight] = useState(0);
  const customerDropRef = useRef<HTMLDivElement>(null);
  const customerItemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const { data: customerSearchData } = useSearchCustomers(
    customerQueryDebounced || undefined,
    { enabled: !!customerQueryDebounced }
  );
  const customerResults: CustomerSearchResult[] = customerQueryDebounced
    ? customerSearchData?.data || []
    : [];
  const activeIndex = Math.min(customerHighlight, customerResults.length - 1);

  useEffect(() => {
    const t = setTimeout(() => setCustomerQueryDebounced(customerQuery), 300);
    return () => clearTimeout(t);
  }, [customerQuery]);

  // Cuộn dòng đang highlight vào tầm nhìn
  useEffect(() => {
    if (showCustomerDrop) {
      customerItemRefs.current[activeIndex]?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [activeIndex, showCustomerDrop]);

  // Đóng panel / danh sách khách khi click ra ngoài
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!customerDropRef.current?.contains(target)) {
        setShowCustomerDrop(false);
      }
      if (!rootRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  const selectCustomer = (c: CustomerSearchResult) => {
    onSelectCustomer(c);
    setCustomerQuery("");
    setShowCustomerDrop(false);
  };

  const handleApply = () => {
    onApply(
      Object.fromEntries(
        Object.entries(temp).map(([k, v]) => [k, v.trim()])
      ) as unknown as OrderAdvancedSearch
    );
    setOpen(false);
  };

  const filterCount =
    Object.values(value).filter(Boolean).length + (selectedCustomer ? 1 : 0);

  const renderField = ({ key, placeholder }: (typeof BASIC_FIELDS)[number]) => (
    <input
      key={key}
      type="text"
      placeholder={placeholder}
      value={temp[key]}
      onChange={(e) => setTemp((p) => ({ ...p, [key]: e.target.value }))}
      className={INPUT_CLASS}
    />
  );

  return (
    <div ref={rootRef} className="relative">
      <div className="flex items-center gap-1">
        {children}
        <button
          onClick={() => {
            if (!open) setTemp(value);
            setOpen((p) => !p);
          }}
          className={`relative p-1.5 border rounded-lg transition-colors ${
            filterCount > 0
              ? "border-brand bg-brand-soft text-brand"
              : "border-gray-300 text-gray-500 hover:bg-gray-50"
          }`}
          title="Tìm kiếm nâng cao">
          <SlidersHorizontal className="w-4 h-4" />
          {filterCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
              {filterCount}
            </span>
          )}
        </button>
      </div>

      {open && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-white border border-gray-200 rounded-xl shadow-lg w-[420px] p-4">
          <div className="space-y-2.5">
            {BASIC_FIELDS.map(renderField)}

            <div ref={customerDropRef} className="relative">
              {selectedCustomer ? (
                <div className="w-full flex items-center justify-between gap-2 border border-brand-border bg-brand-soft rounded-lg px-3 py-2">
                  <span className="text-sm text-brand-dark font-medium truncate">
                    {selectedCustomer.name}
                    {selectedCustomer.code && (
                      <span className="text-brand ml-1 font-normal">
                        ({selectedCustomer.code})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCustomer(null);
                      setCustomerQuery("");
                    }}
                    className="text-brand hover:text-brand-dark flex-shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  placeholder="Theo tên khách hàng"
                  value={customerQuery}
                  onChange={(e) => {
                    setCustomerQuery(e.target.value);
                    setCustomerHighlight(0);
                    setShowCustomerDrop(true);
                  }}
                  onFocus={() => customerQuery && setShowCustomerDrop(true)}
                  onKeyDown={(e) => {
                    if (!showCustomerDrop || customerResults.length === 0)
                      return;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setCustomerHighlight(
                        Math.min(activeIndex + 1, customerResults.length - 1)
                      );
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setCustomerHighlight(Math.max(activeIndex - 1, 0));
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      selectCustomer(customerResults[activeIndex]);
                    } else if (e.key === "Escape") {
                      setShowCustomerDrop(false);
                    }
                  }}
                  className={INPUT_CLASS}
                />
              )}
              {showCustomerDrop &&
                !selectedCustomer &&
                customerResults.length > 0 && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                    {customerResults.map((c, idx) => (
                      <button
                        key={c.id}
                        type="button"
                        ref={(el) => {
                          customerItemRefs.current[idx] = el;
                        }}
                        onClick={() => selectCustomer(c)}
                        onMouseEnter={() => setCustomerHighlight(idx)}
                        className={`w-full text-left px-3 py-2 transition-colors ${
                          idx === activeIndex
                            ? "bg-brand-soft"
                            : "hover:bg-brand-soft"
                        } ${idx > 0 ? "border-t border-gray-50" : ""}`}>
                        <div className="text-sm font-medium text-gray-800">
                          {c.name}
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">
                          {c.code ? `Mã: ${c.code}` : "Chưa có mã"}
                          {c.contactNumber ? ` · ${c.contactNumber}` : ""}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
            </div>

            {isExpanded && EXPANDED_FIELDS.map(renderField)}
          </div>

          <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-gray-100">
            <button
              onClick={() => setIsExpanded((p) => !p)}
              className="px-4 py-1.5 border rounded-lg text-sm text-gray-600 hover:bg-gray-50">
              {isExpanded ? "Thu gọn" : "Mở rộng"}
            </button>
            <button
              onClick={handleApply}
              className="px-4 py-1.5 bg-brand text-white rounded-lg text-sm font-medium hover:bg-brand-dark">
              Tìm kiếm
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
