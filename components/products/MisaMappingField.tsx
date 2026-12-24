"use client";

import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { useMisaCompanies } from "@/lib/hooks/useMisa";
import { toMisaCompanyId, type MisaMapping } from "@/lib/utils/misa-company";
import { MisaItemDropdown } from "./MisaItemDropdown";

/**
 * Liên kết Misa trên form sản phẩm: chọn Misa trước, ô mã chỉ tìm trong Misa đó.
 * Trả về các ô liền nhau, đặt trong grid của form. Chỉ có 1 Misa thì ẩn ô chọn Misa.
 */
export function MisaMappingField({
  value,
  onChange,
}: {
  value: MisaMapping;
  onChange: (value: MisaMapping) => void;
}) {
  const { data: companies = [] } = useMisaCompanies();
  const companyName = companies.find((c) => c.id === value.company)?.name;
  const canChoose = companies.length > 1;

  return (
    <>
      {canChoose && (
        <div>
          <label className="block text-sm font-medium mb-1">Misa</label>
          <SearchableSelect
            options={companies.map((c) => ({
              value: String(c.id),
              label: c.name,
            }))}
            value={String(value.company)}
            onChange={(v) => {
              const company = toMisaCompanyId(v);
              // Mã cũ là của Misa kia, giữ lại sẽ đẩy sai hàng.
              if (company !== value.company)
                onChange({ company, code: "", name: "", unit: "" });
            }}
          />
          <p className="mt-1 text-xs text-gray-500">
            Hóa đơn có sản phẩm này sẽ đẩy vào Misa đã chọn
          </p>
        </div>
      )}
      <div>
        <MisaItemDropdown
          label="Liên kết Misa"
          placeholder={
            canChoose && companyName
              ? `Chọn vật tư hàng hóa của ${companyName}`
              : "Chọn vật tư hàng hóa Misa"
          }
          company={value.company}
          value={value.code || undefined}
          valueName={value.name || undefined}
          onChange={(item) =>
            onChange({
              company: value.company,
              code: item?.code || "",
              name: item?.name || "",
              unit: item?.unitName || "",
            })
          }
        />
        {value.code ? (
          <p className="mt-1 text-xs text-gray-500">
            Đã liên kết: {value.code}
            {value.name ? ` - ${value.name}` : ""}
            {value.unit ? ` (${value.unit})` : ""}
          </p>
        ) : null}
      </div>
    </>
  );
}
