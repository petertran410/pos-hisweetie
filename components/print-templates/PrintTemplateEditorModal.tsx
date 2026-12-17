"use client";

import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { printTemplatesApi } from "@/lib/api/print-templates";
import { X, Info } from "lucide-react";
import { toast } from "react-hot-toast";
import { Editor } from "@tinymce/tinymce-react";
import { PrintPreviewPane } from "./PrintPreviewPane";
import { VariableTokenModal } from "./VariableTokenModal";
import { replaceTokensWithDummy } from "./dummy-data";
import { addPrintSerialNumberColumn } from "@/lib/utils/print";
import { PRINT_FONT_FAMILY, printFontFaceCss } from "@/lib/utils/print-font";
import { registerCellBorderTools } from "./tableCellBorders";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { NumericInput } from "@/components/ui/NumericInput";
import {
  PAPER_PRESETS,
  customPaperCode,
  paperLabel,
  parsePaper,
} from "@/lib/utils/paper";

const CUSTOM_PAPER = "custom";
const PAPER_OPTIONS = [
  ...PAPER_PRESETS.map((code) => ({ value: code, label: paperLabel(code) })),
  { value: CUSTOM_PAPER, label: "Khổ khác (tự nhập)" },
];

/** Biến của dòng hàng hóa (dòng được nhân lên theo số hàng khi in). */
function itemVariableKeys(grouped: unknown): Set<string> {
  const keys = new Set<string>();
  const groups = (grouped ?? {}) as Record<
    string,
    { key: string; isItemVariable?: boolean }[]
  >;
  Object.values(groups).forEach((vars) =>
    vars.forEach((v) => {
      if (v.isItemVariable) keys.add(v.key);
    })
  );
  return keys;
}

interface Props {
  template: any;
  templateFor: string;
  onClose: () => void;
}

export function PrintTemplateEditorModal({
  template,
  templateFor,
  onClose,
}: Props) {
  const [name, setName] = useState(template?.name || "");
  const [code, setCode] = useState(template?.code || "");
  const [content, setContent] = useState(template?.content || "");
  const [isDefault, setIsDefault] = useState(template?.isDefault || false);
  // Khổ có sẵn → chọn trong danh sách; khổ khác → "Khổ khác" + rộng × cao (mm)
  const [initialPaper] = useState(() => parsePaper(template?.paperSize));
  const initialPreset = (PAPER_PRESETS as readonly string[]).includes(
    initialPaper.code
  );
  const [paperChoice, setPaperChoice] = useState(
    initialPreset ? initialPaper.code : CUSTOM_PAPER
  );
  const [customWidth, setCustomWidth] = useState(
    initialPreset ? NaN : initialPaper.width
  );
  const [customHeight, setCustomHeight] = useState(
    initialPreset ? NaN : (initialPaper.height ?? NaN)
  );
  // null = khổ tự nhập chưa hợp lệ
  const paperSize =
    paperChoice === CUSTOM_PAPER
      ? customPaperCode(
          customWidth,
          Number.isFinite(customHeight) ? customHeight : null
        )
      : paperChoice;
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const editorRef = useRef<any>(null);
  const queryClient = useQueryClient();

  const { data: variablesGrouped } = useQuery({
    queryKey: ["print-variables", templateFor],
    queryFn: () => printTemplatesApi.getVariables(templateFor),
  });

  const itemKeys = itemVariableKeys(variablesGrouped);

  const saveMutation = useMutation({
    mutationFn: (data: any) =>
      template
        ? printTemplatesApi.update(template.id, data)
        : printTemplatesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["print-templates"] });
      toast.success(template ? "Đã cập nhật mẫu in" : "Đã tạo mẫu in");
      onClose();
    },
    onError: () => toast.error("Lỗi khi lưu mẫu in"),
  });

  const handleSave = () => {
    if (!name.trim() || !code.trim()) {
      toast.error("Vui lòng nhập tên và mã mẫu in");
      return;
    }
    if (!paperSize) {
      toast.error(
        "Khổ giấy chưa đúng: giấy cuộn rộng 30–120 mm; giấy tờ rộng và cao 20–1000 mm"
      );
      return;
    }
    saveMutation.mutate({
      name,
      code,
      templateFor,
      content,
      isDefault,
      paperSize,
    });
  };

  const previewHtml = addPrintSerialNumberColumn(
    replaceTokensWithDummy(content, templateFor, itemKeys),
    templateFor
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      {/* palette-orig: trình sửa mẫu in là "giấy", luôn hiển thị sáng. */}
      <div className="palette-orig bg-white w-full h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-3 border-b">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold">
              {template ? "Sửa mẫu in" : "Tạo mẫu in mới"}
            </h2>
            <button
              onClick={() => setTokenModalOpen(true)}
              className="text-gray-400 hover:text-brand"
              title="Danh sách token">
              <Info className="w-4 h-4" />
            </button>
          </div>
          <button onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form row */}
        <div className="flex items-center gap-4 px-6 py-3 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium whitespace-nowrap">
              Tên mẫu in
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border rounded px-3 py-1.5 text-sm w-64"
              placeholder="VD: Mẫu A5 final"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium whitespace-nowrap">
              Mã mẫu
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="border rounded px-3 py-1.5 text-sm w-48"
              placeholder="VD: invoice_a5"
              disabled={!!template}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium whitespace-nowrap">
              Khổ giấy
            </label>
            <div className="w-52">
              <SearchableSelect
                size="sm"
                options={PAPER_OPTIONS}
                value={paperChoice}
                onChange={(next) => {
                  // Chuyển sang "Khổ khác": điền sẵn rộng × cao của khổ đang chọn để sửa tiếp
                  if (next === CUSTOM_PAPER && paperChoice !== CUSTOM_PAPER) {
                    const current = parsePaper(paperChoice);
                    setCustomWidth(current.width);
                    setCustomHeight(current.height ?? NaN);
                  }
                  setPaperChoice(next);
                }}
              />
            </div>
            {paperChoice === CUSTOM_PAPER && (
              <>
                <NumericInput
                  value={customWidth}
                  onValueChange={setCustomWidth}
                  onClear={() => setCustomWidth(NaN)}
                  maxFractionDigits={0}
                  formatWhileTyping={false}
                  placeholder="Rộng"
                  className="border rounded px-2 py-1.5 text-sm w-16 text-right"
                />
                <span className="text-sm text-gray-400">×</span>
                <NumericInput
                  value={customHeight}
                  onValueChange={setCustomHeight}
                  onClear={() => setCustomHeight(NaN)}
                  maxFractionDigits={0}
                  formatWhileTyping={false}
                  placeholder="Cao"
                  className="border rounded px-2 py-1.5 text-sm w-16 text-right"
                />
                <span className="text-sm text-gray-500">mm</span>
                <span
                  className={`text-xs whitespace-nowrap ${
                    paperSize || !Number.isFinite(customWidth)
                      ? "text-gray-500"
                      : "text-red-600"
                  }`}>
                  {paperSize
                    ? paperLabel(paperSize)
                    : Number.isFinite(customWidth)
                      ? "Cuộn rộng 30–120 mm · tờ 20–1000 mm"
                      : "Bỏ trống cao = giấy cuộn"}
                </span>
              </>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm ml-auto">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            Đặt làm mẫu mặc định
          </label>
        </div>

        {/* Editor + Preview */}
        <div className="flex-1 flex overflow-hidden">
          <div className="w-1/2 border-r overflow-hidden flex flex-col">
            <Editor
              tinymceScriptSrc="/tinymce/tinymce.min.js"
              licenseKey="gpl"
              onInit={(_evt, editor) => (editorRef.current = editor)}
              value={content}
              onEditorChange={(val) => setContent(val)}
              init={{
                height: "100%",
                menubar: false,
                plugins: [
                  "advlist",
                  "autolink",
                  "lists",
                  "link",
                  "image",
                  "charmap",
                  "preview",
                  "searchreplace",
                  "visualblocks",
                  "code",
                  "fullscreen",
                  "table",
                  "wordcount",
                ],
                toolbar:
                  "undo redo | blocks fontfamily fontsize | bold italic underline forecolor backcolor | " +
                  "alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | " +
                  "table cellborders | removeformat code",
                // Bấm chuột phải vào ô bảng có thêm "Đường kẻ ô" (ẩn/hiện từng cạnh).
                contextmenu: "link image table cellborders",
                // Menu cần biết dòng hàng hóa (nhân lên khi in): đọc biến từ cache.
                setup: (editor) =>
                  registerCellBorderTools(editor, () =>
                    itemVariableKeys(
                      queryClient.getQueryData(["print-variables", templateFor])
                    )
                  ),
                // Soạn bằng đúng font khi in (Be Vietnam Pro); ô Font chỉ còn
                // font này vì bản in luôn ép Be Vietnam Pro.
                content_style: `${printFontFaceCss(
                  typeof window === "undefined" ? "" : window.location.origin
                )}
body { font-family: ${PRINT_FONT_FAMILY}; font-size: 13px; }`,
                font_family_formats:
                  "Be Vietnam Pro='Be Vietnam Pro', Arial, sans-serif",
                branding: false,
                promotion: false,
                table_default_attributes: {
                  border: "0",
                  cellpadding: "4",
                  cellspacing: "0",
                },
                table_default_styles: {
                  "border-collapse": "collapse",
                  width: "100%",
                },
              }}
            />
          </div>
          <div className="w-1/2 bg-gray-100 p-4 overflow-auto">
            <div className="text-xs text-gray-500 mb-2">
              Xem trước mẫu in (dữ liệu mẫu)
            </div>
            <PrintPreviewPane
              html={previewHtml}
              paperSize={paperSize}
              orientation={template?.orientation}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-6 py-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg hover:bg-gray-50">
            Bỏ qua
          </button>
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="px-4 py-2 bg-brand text-white rounded-lg hover:bg-brand-dark disabled:opacity-50">
            {saveMutation.isPending ? "Đang lưu..." : "Lưu"}
          </button>
        </div>

        {tokenModalOpen && (
          <VariableTokenModal
            templateFor={templateFor}
            onClose={() => setTokenModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
