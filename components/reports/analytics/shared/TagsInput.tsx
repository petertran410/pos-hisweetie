"use client";

import { useState } from "react";
import { X } from "lucide-react";

/**
 * Ô tự điền nhiều chuỗi: gõ rồi Enter (hoặc rời ô) để thêm, bấm × để bỏ.
 * Bỏ khoảng trắng thừa và chuỗi trùng (không phân biệt hoa thường).
 */
export function TagsInput({
  values,
  onChange,
  placeholder,
}: {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const add = () => {
    const v = text.trim().replace(/\s+/g, " ");
    setText("");
    if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase()))
      onChange([...values, v]);
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5 w-full border border-gray-200 rounded-lg px-2 py-1.5 bg-white focus-within:ring-2 focus-within:ring-brand">
      {values.map((v) => (
        <span
          key={v}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-soft text-brand-dark text-xs font-medium">
          {v}
          <button
            type="button"
            className="hover:text-red-500"
            aria-label={`Bỏ ${v}`}
            onClick={() => onChange(values.filter((x) => x !== v))}>
            <X className="w-3 h-3" />
          </button>
        </span>
      ))}
      <input
        className="flex-1 min-w-[120px] px-1 py-0.5 text-sm outline-none bg-transparent"
        value={text}
        placeholder={values.length ? "" : placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && values.length)
            onChange(values.slice(0, -1));
        }}
      />
    </div>
  );
}
