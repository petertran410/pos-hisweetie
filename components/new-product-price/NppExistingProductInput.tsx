"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ProductPickerDropdown } from "@/components/products/ProductPickerDropdown";
import { CodeLink } from "@/components/shared/CodeLink";

/**
 * Mã sản phẩm đã được tạo trước: dán mã hoặc tìm theo tên rồi chọn.
 * Phải chọn từ kết quả tìm nên không gõ nhầm mã không tồn tại.
 */
export function NppExistingProductInput({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (code: string | null) => void;
}) {
  const [picked, setPicked] = useState<{ code: string; name: string } | null>(
    null,
  );
  return (
    <div>
      {value ? (
        <div className="flex h-[42px] items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 text-sm">
          <span className="min-w-0 truncate">
            <CodeLink entity="product" code={value} />
            {picked?.code === value && (
              <span className="text-gray-700"> · {picked.name}</span>
            )}
          </span>
          <button
            type="button"
            title="Bỏ mã sản phẩm"
            onClick={() => onChange(null)}
            className="p-1 rounded hover:bg-gray-100 text-gray-500">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <ProductPickerDropdown
          placeholder="Dán mã hoặc tìm theo tên sản phẩm..."
          onAddProduct={(p: { code: string; name: string }) => {
            setPicked({ code: p.code, name: p.name });
            onChange(p.code);
          }}
        />
      )}
      <p className="mt-1 text-xs text-gray-500">
        Dùng khi sản phẩm đã được tạo trước ở Danh sách hàng hóa: áp dụng sẽ cập
        nhật sản phẩm này. Để trống = tạo sản phẩm mới.
      </p>
    </div>
  );
}
