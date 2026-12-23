import { toast } from "sonner";
import { API_URL, getAuthHeaders } from "@/lib/config/api";
import { printTemplatesApi } from "@/lib/api/print-templates";
import {
  PRINT_FONT_ENFORCE_CSS,
  printFontCss,
  printFontEmbeddedFaceCss,
  waitForPrintFonts,
  warmUpEmbeddedPrintFonts,
} from "@/lib/utils/print-font";
import {
  PRINT_FRAME_SANDBOX,
  sanitizePrintHtml,
} from "@/lib/utils/html-safety";
import {
  MM_TO_PX,
  type Paper,
  contentWidthMm,
  pageRule,
  pageSizeMm,
  parsePaper,
  rollPrintableWidth,
} from "@/lib/utils/paper";
import {
  type ThermalPrinter,
  canvasToMono,
  escPosRaster,
  getThermalPrinter,
  sendToThermalPrinter,
  thermalHead,
} from "@/lib/utils/thermal-printer";

const ITEM_TABLE_HEADER_GROUPS = [
  ["san pham", "ten hang", "hang hoa", "ma hang"],
  ["don gia"],
  ["so luong", "sl"],
  ["don vi", "dvt"],
  ["thanh tien"],
];
function normalizePrintText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getDirectCells(row: HTMLTableRowElement): HTMLTableCellElement[] {
  return Array.from(row.children).filter(
    (child): child is HTMLTableCellElement =>
      child instanceof HTMLTableCellElement &&
      (child.tagName === "TD" || child.tagName === "TH")
  );
}

function createSerialCell(
  document: Document,
  sourceCell: HTMLTableCellElement,
  value: string
): HTMLTableCellElement {
  const serialCell = document.createElement(
    sourceCell.tagName.toLowerCase()
  ) as HTMLTableCellElement;
  serialCell.textContent = value;
  serialCell.removeAttribute("width");
  serialCell.style.cssText =
    "width:1%;min-width:0;max-width:1%;padding-left:4px;padding-right:4px;" +
    "text-align:center;white-space:nowrap;font-size:10px;";
  return serialCell;
}

function addSerialColumnDefinition(
  document: Document,
  table: HTMLTableElement
): void {
  let colGroup = Array.from(table.children).find(
    (child): child is HTMLElement => child.tagName.toLowerCase() === "colgroup"
  );

  if (!colGroup) {
    colGroup = document.createElement("colgroup");
    table.insertBefore(colGroup, table.firstChild);
  }

  const serialColumn = document.createElement("col");
  serialColumn.setAttribute("width", "1%");
  serialColumn.style.width = "1%";
  serialColumn.style.minWidth = "0";
  colGroup.insertBefore(serialColumn, colGroup.firstChild);
}

/**
 * The item table is stored as an editable HTML template, so the serial-number
 * column is added after the backend has rendered the template. This keeps
 * existing saved templates working without changing their stored content.
 */
/** Chữ của dòng tiêu đề bảng hàng hoá: khớp ≥3 nhóm tên cột quen thuộc (Sản phẩm, SL, Đơn giá…). */
function isItemTableHeaderText(text: string): boolean {
  const headerText = normalizePrintText(text);
  return (
    ITEM_TABLE_HEADER_GROUPS.filter((group) => group.some((header) => headerText.includes(header)))
      .length >= 3
  );
}

export function addPrintSerialNumberColumn(
  content: string,
  templateFor: string
): string {
  if (
    !content ||
    (templateFor !== "order" && templateFor !== "invoice") ||
    typeof DOMParser === "undefined"
  ) {
    return content;
  }

  const document = new DOMParser().parseFromString(
    `<div id="print-root">${content}</div>`,
    "text/html"
  );
  const root = document.querySelector("#print-root");
  if (!root) return content;

  const tables = Array.from(root.querySelectorAll("table"));
  for (const table of tables) {
    const rows = Array.from(table.querySelectorAll("tr")).filter(
      (row) => row.closest("table") === table
    ) as HTMLTableRowElement[];

    const headerRow = rows.find(
      (row) => getDirectCells(row).length >= 3 && isItemTableHeaderText(row.textContent || "")
    );

    if (!headerRow) continue;

    const headerCells = getDirectCells(headerRow);
    const hasSerialNumber = headerCells.some((cell) =>
      normalizePrintText(cell.textContent || "").includes("stt")
    );
    if (hasSerialNumber) return root.innerHTML;

    addSerialColumnDefinition(document, table);

    const headerCell = createSerialCell(document, headerCells[0], "STT");
    headerRow.insertBefore(headerCell, headerRow.firstChild);

    let serialNumber = 1;
    const headerIndex = rows.indexOf(headerRow);
    for (const row of rows.slice(headerIndex + 1)) {
      const cells = getDirectCells(row);
      const hasColspan = cells.some((cell) => cell.hasAttribute("colspan"));
      if (!cells.length || hasColspan || cells.length !== headerCells.length) {
        continue;
      }

      const serialCell = createSerialCell(
        document,
        cells[0],
        String(serialNumber++)
      );
      row.insertBefore(serialCell, row.firstChild);
    }

    return root.innerHTML;
  }

  return content;
}

export function buildPrintDocumentHtml(
  content: string,
  /** Luật `@page` theo khổ giấy của mẫu (`pageRule`); không có → khổ trong hộp thoại in, lề 8 mm. */
  page?: string,
  /**
   * Mọi bản in dùng Be Vietnam Pro (lib/utils/print-font.ts). `fontCss` thay
   * CSS font mặc định — ảnh SVG cần bản nhúng data: (renderPrintImage).
   */
  options?: { fontCss?: string }
): string {
  // Nội dung từ máy chủ (dữ liệu bản ghi + thân mẫu in) → lọc trước khi ghi.
  const safeContent = sanitizePrintHtml(content);
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title></title>
  <style>
    ${page ?? "@page { margin: 8mm; }"}
    html, body {
      width: 100%;
      max-width: 100%;
      margin: 0;
      padding: 0;
    }
    body {
      font-size: 13px;
      color: #000;
      overflow-wrap: anywhere;
    }
    .print-content {
      width: 100%;
      max-width: 100%;
    }
    table {
      width: 100% !important;
      max-width: 100% !important;
      border-collapse: collapse;
    }
    td, th { padding: 4px 8px; }
    h1, h2, h3 { margin: 8px 0; }
    img, svg, canvas {
      max-width: 100% !important;
      height: auto;
    }
    * { box-sizing: border-box; }
    /* In nhiều phiếu một lần (printEntities): mỗi phiếu bắt đầu ở trang mới */
    .print-doc { display: flow-root; }
    .print-doc + .print-doc { break-before: page; }
  </style>
  <style>${options?.fontCss ?? printFontCss()}</style>
</head>
<body><div class="print-content">${safeContent}</div></body>
</html>`;
}

/** Khổ giấy của mẫu in (cột paperSize + orientation). */
export interface TemplatePaper {
  paperSize?: string | null;
  orientation?: string | null;
}

/** Luật `@page` theo khổ của mẫu (giấy cuộn chưa đo thì trang dài 1 tờ A4). */
export function templatePageRule(
  template: TemplatePaper | undefined,
  fallbackPaper = "A5"
): string {
  return pageRule(
    parsePaper(template?.paperSize, fallbackPaper),
    template?.orientation === "landscape",
    297
  );
}

/**
 * In theo khổ giấy của mẫu. Mẫu giấy cuộn (K58, K80…) mà trình duyệt này đã
 * chọn máy in nhiệt Bluetooth → in thẳng ra máy đó; còn lại → hộp thoại in.
 * `content` là mảng: nhiều phiếu cùng mẫu, in chung một lần.
 */
async function printInFrame(
  content: string | string[],
  template: TemplatePaper | undefined,
  fallbackPaper = "A5"
): Promise<void> {
  const contents = [content].flat();
  const paper = parsePaper(template?.paperSize, fallbackPaper);
  const printer = paper.roll ? getThermalPrinter() : null;
  if (!printer) return printInDialog(contents, template, fallbackPaper);
  let sent = 0;
  try {
    let confirmed = true;
    // Gửi lần lượt từng phiếu để máy in cắt giấy sau mỗi phiếu
    for (const item of contents) {
      const result = await printThermal(item, paper, printer);
      confirmed = confirmed && result.confirmed;
      sent++;
    }
    if (confirmed) toast.success("Đã gửi lệnh in ra máy in Bluetooth");
    else toast.warning(THERMAL_UNCONFIRMED, { duration: 10_000 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const progress =
      contents.length > 1 ? ` (đã gửi ${sent}/${contents.length} phiếu)` : "";
    toast.error(`Không in được ra máy in Bluetooth${progress}: ${reason}`, {
      duration: 10_000,
      action: {
        label: "Mở hộp thoại in",
        // Chỉ các phiếu chưa gửi, tránh in trùng
        onClick: () =>
          void printInDialog(contents.slice(sent), template, fallbackPaper),
      },
    });
  }
}

/** Máy in không trả lời lệnh hỏi trạng thái: đã gửi nhưng không chắc phiếu ra. */
export const THERMAL_UNCONFIRMED =
  "Đã gửi lệnh in nhưng máy in Bluetooth chưa phản hồi. Nếu phiếu không ra, kiểm tra máy in đã bật và không đang nối với điện thoại.";

/**
 * In nội dung trong iframe ẩn, ĐÚNG khổ giấy của mẫu (máy in nhận khổ này).
 * Giấy cuộn: đo chiều dài phiếu rồi đặt trang dài đúng bằng đó, đỡ in thừa
 * giấy trắng (nhiều phiếu: theo phiếu dài nhất). Resolve khi hộp thoại in đóng.
 */
async function printInDialog(
  contents: string[],
  template: TemplatePaper | undefined,
  fallbackPaper = "A5"
): Promise<void> {
  const paper = parsePaper(template?.paperSize, fallbackPaper);
  const landscape = template?.orientation === "landscape";
  // Rộng bằng vùng nội dung của tờ giấy để đo được chiều dài phiếu.
  const width = Math.round(contentWidthMm(paper, landscape) * MM_TO_PX);
  const iframe = document.createElement("iframe");
  iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:10px;border:0`;
  iframe.setAttribute("sandbox", PRINT_FRAME_SANDBOX);
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    throw new Error("Không tạo được iframe in");
  }

  // Lọc từng phiếu trước khi ghép: thẻ thiếu đóng trong mẫu không nuốt phiếu sau
  const content =
    contents.length > 1
      ? contents
          .map((c) => `<div class="print-doc">${sanitizePrintHtml(c)}</div>`)
          .join("")
      : contents[0];

  doc.open();
  doc.write(buildPrintDocumentHtml(content, pageRule(paper, landscape)));
  doc.close();

  // Đợi render xong rồi in, resolve sau khi print dialog đóng
  return new Promise<void>((resolve) => {
    const cleanup = () => setTimeout(() => iframe.remove(), 100);
    iframe.onload = async () => {
      const win = iframe.contentWindow;
      if (!win) {
        cleanup();
        resolve();
        return;
      }
      await waitForPrintFonts(doc);
      if (paper.roll) {
        // Luật @page đặt sau thắng luật trước. +2 mm để dòng cuối không tràn sang trang 2.
        const docs = [...doc.querySelectorAll<HTMLElement>(".print-doc")];
        const contentHeight = docs.length
          ? Math.max(...docs.map((d) => d.offsetHeight))
          : doc.documentElement.scrollHeight;
        const height = contentHeight / MM_TO_PX + 2 * paper.marginY + 2;
        const style = doc.createElement("style");
        style.textContent = pageRule(paper, landscape, height);
        doc.head.appendChild(style);
      }
      win.focus();
      win.print(); // blocking trên hầu hết browser — chờ user đóng print dialog
      cleanup();
      resolve();
    };
  });
}

type PickableTemplate = { id: number; isDefault?: boolean; paperSize?: string | null };

/**
 * Mẫu dùng để in: mẫu được chỉ định → (khi in, trên máy đã chọn máy in nhiệt
 * Bluetooth) mẫu giấy cuộn, ưu tiên đúng khổ máy in → mẫu mặc định → mẫu đầu tiên.
 */
function pickTemplate<T extends PickableTemplate>(
  templates: T[],
  templateId?: number,
  forPrinter = true
): T {
  const chosen = templateId ? templates.find((t) => t.id === templateId) : undefined;
  if (chosen) return chosen;
  const printer = forPrinter ? getThermalPrinter() : null;
  if (printer) {
    const rolls = templates.filter((t) => parsePaper(t.paperSize).roll);
    const fits = rolls.filter((t) => parsePaper(t.paperSize).width === printer.paper);
    const roll = fits.find((t) => t.isDefault) ?? fits[0] ?? rolls.find((t) => t.isDefault) ?? rolls[0];
    if (roll) return roll;
  }
  return templates.find((t) => t.isDefault) ?? templates[0];
}

/** Chọn mẫu in (`pickTemplate`) và render nội dung cho entity. */
async function renderEntityPrint(
  templateFor: string,
  entityId: number,
  templateId?: number,
  /** false: dựng ảnh gửi đi (Zalo), không đổi mẫu theo máy in của máy này. */
  forPrinter = true
): Promise<{
  template: { id: number; paperSize?: string | null; orientation?: string | null };
  content: string;
}> {
  const templates = await printTemplatesApi.getAll({
    templateFor,
    isActive: true,
  });

  if (!templates?.length) {
    throw new Error(`Chưa có mẫu in cho loại "${templateFor}"`);
  }

  const template = pickTemplate(templates, templateId, forPrinter);

  const preview = await printTemplatesApi.renderPreview(template.id, entityId);

  if (!preview?.content) {
    throw new Error("Không render được nội dung in");
  }
  return { template, content: preview.content };
}

export async function printEntity(
  templateFor: string,
  entityId: number,
  templateId?: number
): Promise<void> {
  const { template, content } = await renderEntityPrint(
    templateFor,
    entityId,
    templateId
  );
  await printInFrame(addPrintSerialNumberColumn(content, templateFor), template);
}

/** Số phiếu dựng cùng lúc khi in hàng loạt. */
const BULK_RENDER_CONCURRENCY = 5;
/** Backend cho 300 lần dựng phiếu/phút/người; quá thì chờ hết cửa sổ rồi chạy tiếp. */
const RATE_LIMIT_WAIT_MS = 10_000;
const RATE_LIMIT_MAX_WAITS = 7;

/** Dựng 1 phiếu; bị giới hạn tần suất (429) thì chờ rồi thử lại. */
async function renderPreviewPatiently(
  templateId: number,
  entityId: number,
  entityType?: string
): Promise<string> {
  for (let waits = 0; ; waits++) {
    try {
      const preview = await printTemplatesApi.renderPreview(
        templateId,
        entityId,
        entityType
      );
      if (!preview?.content) {
        throw new Error("Không render được nội dung in");
      }
      return preview.content;
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      if (status !== 429 || waits >= RATE_LIMIT_MAX_WAITS) throw error;
      await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_WAIT_MS));
    }
  }
}

/**
 * In nhiều chứng từ cùng loại trong MỘT bản in (một hộp thoại in / một file
 * PDF), theo thứ tự `entityIds`, mỗi chứng từ bắt đầu ở trang mới. Một phiếu
 * dựng lỗi → báo lỗi và không in gì, tránh thiếu phiếu mà không ai biết.
 */
async function printMany(
  templateFor: string,
  entityIds: number[],
  options: { templateId?: number; entityType?: string; missing?: string } = {}
): Promise<void> {
  if (!entityIds.length) return;
  const templates = await printTemplatesApi.getAll({
    templateFor,
    isActive: true,
  });
  if (!templates?.length) {
    throw new Error(
      options.missing ?? `Chưa có mẫu in cho loại "${templateFor}"`
    );
  }
  const template = pickTemplate<PickableTemplate & TemplatePaper>(
    templates,
    options.templateId
  );

  const contents: string[] = new Array(entityIds.length);
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < entityIds.length) {
      const index = next++;
      try {
        const content = await renderPreviewPatiently(
          template.id,
          entityIds[index],
          options.entityType
        );
        contents[index] = addPrintSerialNumberColumn(content, templateFor);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(BULK_RENDER_CONCURRENCY, entityIds.length) },
      worker
    )
  );
  await printInFrame(contents, template);
}

/** Như `printEntity` nhưng cho nhiều chứng từ đã tick, gộp vào một bản in. */
export function printEntities(
  templateFor: string,
  entityIds: number[],
  templateId?: number
): Promise<void> {
  return printMany(templateFor, entityIds, { templateId });
}

/** Như `printDeliverySlip` nhưng cho nhiều chứng từ, gộp vào một bản in. */
export function printDeliverySlips(
  entityType: "order" | "invoice",
  entityIds: number[]
): Promise<void> {
  return printMany("delivery", entityIds, {
    entityType: entityType === "order" ? "order_delivery" : "invoice_delivery",
    missing: "Chưa có mẫu in phiếu giao hàng",
  });
}

const PENDING_PRINT_KEY = "pending-print";

/**
 * Lưu yêu cầu in để trang đích sau redirect tự xử lý.
 * Nếu followUpDelivery = true, sau khi in xong sẽ tự động in phiếu giao hàng.
 */
export function queuePrintAfterRedirect(
  templateFor: string,
  entityId: number,
  options?: { followUpDelivery?: boolean }
): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(
    PENDING_PRINT_KEY,
    JSON.stringify({
      templateFor,
      entityId,
      followUpDelivery: options?.followUpDelivery ?? false,
    })
  );
}

/**
 * Đọc và xóa yêu cầu in pending. Trả về null nếu không có.
 */
export function consumePendingPrint(): {
  templateFor: string;
  entityId: number;
  followUpDelivery?: boolean;
} | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(PENDING_PRINT_KEY);
  if (!raw) return null;
  sessionStorage.removeItem(PENDING_PRINT_KEY);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * In phiếu giao hàng dùng chung 1 template cho cả order lẫn invoice.
 * Template được lưu với templateFor: 'delivery'.
 * entityType truyền vào backend để dùng đúng loader.
 */
export async function printDeliverySlip(
  entityType: "order" | "invoice",
  entityId: number
): Promise<void> {
  const templates = await printTemplatesApi.getAll({
    templateFor: "delivery",
    isActive: true,
  });

  if (!templates?.length) {
    throw new Error("Chưa có mẫu in phiếu giao hàng");
  }

  const template = pickTemplate(templates);
  const resolvedEntityType =
    entityType === "order" ? "order_delivery" : "invoice_delivery";

  const preview = await printTemplatesApi.renderPreview(
    template.id,
    entityId,
    resolvedEntityType
  );

  if (!preview?.content) {
    throw new Error("Không render được nội dung in");
  }
  await printInFrame(preview.content, template);
}

/**
 * In phiếu hoàn hàng ký gửi (template code KG_RETURN, templateFor 'consignment').
 * entityType 'consignment_return' để backend dùng đúng loader.
 */
export async function printConsignmentReturn(returnId: number): Promise<void> {
  const template: any = await printTemplatesApi.getByCode("KG_RETURN");
  if (!template?.id) {
    throw new Error("Chưa có mẫu in phiếu hoàn hàng ký gửi");
  }

  const preview = await printTemplatesApi.renderPreview(
    template.id,
    returnId,
    "consignment_return"
  );

  if (!preview?.content) {
    throw new Error("Không render được nội dung in");
  }
  await printInFrame(preview.content, template);
}

/**
 * In phiếu xuất kho theo hóa đơn thực tế (templateFor 'warehouse_export').
 * Khổ giấy lấy theo mẫu in (mặc định A4 dọc) — chọn "Lưu dưới dạng PDF" trong
 * hộp thoại in để xuất PDF.
 */
export async function printWarehouseExport(invoiceId: number): Promise<void> {
  const templates = await printTemplatesApi.getAll({
    templateFor: "warehouse_export",
    isActive: true,
  });

  if (!templates?.length) {
    throw new Error("Chưa có mẫu in phiếu xuất kho");
  }

  const template = templates.find((t: any) => t.isDefault) || templates[0];
  const preview = await printTemplatesApi.renderPreview(template.id, invoiceId);

  if (!preview?.content) {
    throw new Error("Không render được nội dung in");
  }
  // Mẫu xuất kho cũ không ghi khổ thì in A4
  await printInFrame(preview.content, template, "A4");
}

/** Ảnh trong mẫu in → data URL (CORS trực tiếp, không được thì qua backend); lỗi → null. */
async function imageToDataUrl(src: string): Promise<string | null> {
  if (src.startsWith("data:")) return src;
  const toDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  try {
    const res = await fetch(src, { mode: "cors" });
    if (res.ok) return toDataUrl(await res.blob());
  } catch {
    // host không cho CORS (vd ảnh QR VietQR) → tải qua backend
  }
  try {
    const res = await fetch(
      `${API_URL}/smax/chat/media?url=${encodeURIComponent(src)}`,
      { headers: getAuthHeaders() }
    );
    if (res.ok) return toDataUrl(await res.blob());
  } catch {
    // bỏ ảnh, vẫn chụp phần còn lại
  }
  return null;
}

type PrintUnit = { el: HTMLElement; top: number; bottom: number; header: boolean; table: Element | null };

/**
 * Khối không cắt ngang khi chia trang: dòng bảng, ảnh, phần tử không chứa khối con
 * (đoạn chữ, ô thông tin…). Đo vị trí trong iframe đã dựng bản in.
 */
function printUnits(doc: Document): PrintUnit[] {
  const win = doc.defaultView!;
  const atomic = (el: Element) => el.tagName === "TR" || el.tagName === "IMG";
  const hasBlockInside = (el: Element) =>
    [...el.querySelectorAll("*")].some(
      (d) => atomic(d) || (d.tagName !== "COL" && !win.getComputedStyle(d).display.startsWith("inline"))
    );
  // Phần tử trong iframe khác realm → so tagName, không dùng instanceof
  const cells = (tr: Element) => [...tr.children].filter((c) => c.tagName === "TD" || c.tagName === "TH");
  const units: HTMLElement[] = [];
  const walk = (el: HTMLElement) => {
    // Định nghĩa cột cao bằng cả bảng, ẩn đi là mất cột → luôn giữ
    if (el.tagName === "COLGROUP" || el.tagName === "COL") return;
    if (atomic(el) || !hasBlockInside(el)) units.push(el);
    else for (const c of el.children) walk(c as HTMLElement);
  };
  for (const c of doc.body.children) walk(c as HTMLElement);
  return units
    .map((el) => {
      const r = el.getBoundingClientRect();
      const header =
        el.tagName === "TR" &&
        (el.parentElement?.tagName === "THEAD" ||
          (cells(el).length > 0 && cells(el).every((c) => c.tagName === "TH")) ||
          (cells(el).length >= 3 && isItemTableHeaderText(el.textContent || "")));
      return { el, top: r.top, bottom: r.bottom, header, table: el.closest("table") };
    })
    .filter((u) => u.bottom > u.top);
}

/**
 * Chia khối theo trang: trang 1 dùng tối đa `first` px tính từ đầu tài liệu (đã gồm lề trên),
 * các trang sau tối đa `next` px; bảng bị tách thì lặp lại dòng tiêu đề ở trang sau.
 */
function paginate(units: PrintUnit[], first: number, next: number): PrintUnit[][] {
  const pages: PrintUnit[][] = [];
  let cur: PrintUnit[] = [];
  let start = 0;
  let extra = 0;
  for (const u of units) {
    if (!u.header && cur.some((c) => !c.header) && u.bottom - start + extra > (pages.length ? next : first)) {
      pages.push(cur);
      const header = units.filter((h) => h.header && u.table && h.table === u.table);
      cur = [...header];
      extra = header.reduce((n, h) => n + h.bottom - h.top, 0);
      start = u.top;
    }
    cur.push(u);
  }
  pages.push(cur);
  return pages;
}

/**
 * Dựng bản in trong iframe ẩn rộng `width` px (lề `padding` mm như khi in) để
 * chụp thành ảnh: ảnh ngoài và font được nhúng sẵn, vì ảnh SVG không tải được.
 */
async function withSnapshotFrame<T>(
  content: string,
  width: number,
  padding: { x: number; y: number },
  capture: (doc: Document) => Promise<T>
): Promise<T> {
  // Ảnh ngoài làm "bẩn" canvas → nhúng thẳng data URL
  const parsed = new DOMParser().parseFromString(content, "text/html");
  await Promise.all(
    [...parsed.images].map(async (img) => {
      const data = await imageToDataUrl(img.src);
      if (data) img.src = data;
      else img.remove();
    })
  );

  const iframe = document.createElement("iframe");
  iframe.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:10px;border:0;visibility:hidden`;
  iframe.setAttribute("sandbox", PRINT_FRAME_SANDBOX);
  document.body.appendChild(iframe);
  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error("Không tạo được iframe chụp bản in");
    const loaded = new Promise((resolve) => {
      iframe.onload = resolve;
      setTimeout(resolve, 3000);
    });
    // Ảnh SVG không tải font ngoài → nhúng font dạng data: (cả khi đo trang).
    const faceCss = await printFontEmbeddedFaceCss();
    const fontCss = `${faceCss}\n${PRINT_FONT_ENFORCE_CSS}`;
    doc.open();
    doc.write(
      buildPrintDocumentHtml(parsed.body.innerHTML, undefined, { fontCss }).replace(
        "</head>",
        // Lề giấy như khi in (@page margin) + nền trắng
        `<style>body{padding:${padding.y}mm ${padding.x}mm;background:#fff}</style></head>`
      )
    );
    doc.close();
    await loaded;
    await waitForPrintFonts(doc);
    // Mồi font cho ảnh SVG, nếu không trang chụp đầu có thể mất chữ.
    await warmUpEmbeddedPrintFonts(faceCss);
    return await capture(doc);
  } finally {
    iframe.remove();
  }
}

/**
 * Vẽ tài liệu (XHTML đã serialize) cỡ `width`×`height` px lên canvas nền trắng,
 * phóng `scale` lần. Ảnh SVG nạp font dần (mỗi độ đậm × bảng chữ một file):
 * vẽ lại tới khi lượng mực đứng yên ~100 ms, kẻo phiếu đầu tiên mất chữ.
 */
async function drawSnapshot(
  xhtml: string,
  width: number,
  height: number,
  scale: number
): Promise<HTMLCanvasElement> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] < 128) ink++;
    return ink;
  };
  const deadline = performance.now() + 3000;
  let last = draw();
  for (let stable = 0; stable < 3 && performance.now() < deadline; ) {
    await new Promise((resolve) => setTimeout(resolve, 35));
    const ink = draw();
    stable = ink > 0 && ink === last ? stable + 1 : 0;
    last = ink;
  }
  return canvas;
}

export async function renderPrintImage(
  templateFor: "invoice" | "order",
  entityId: number,
  fileName: string
): Promise<File[]> {
  const { template, content } = await renderEntityPrint(
    templateFor,
    entityId,
    undefined,
    false
  );
  const paper = parsePaper(template.paperSize);
  const page = pageSizeMm(paper, template.orientation === "landscape");
  const width = Math.round(page.width * MM_TO_PX);

  return withSnapshotFrame(
    addPrintSerialNumberColumn(content, templateFor),
    width,
    { x: paper.marginX, y: paper.marginY },
    async (doc) => {
      // Giấy cuộn: 1 ảnh dài bằng cả phiếu; giấy tờ: chia trang theo chiều cao tờ
      const pageHeight = page.height
        ? Math.round(page.height * MM_TO_PX)
        : doc.documentElement.scrollHeight;
      // Lề trên/dưới mỗi trang = padding của body
      const margin = Math.round(paper.marginY * MM_TO_PX);
      const units = printUnits(doc);
      const pages = page.height
        ? paginate(units, pageHeight - margin, pageHeight - 2 * margin)
        : [units];

      // x2 cho chữ nét khi khách phóng to trên Zalo
      const scale = 2;
      const files: File[] = [];
      for (let i = 0; i < pages.length; i++) {
        const keep = new Set(pages[i].map((u) => u.el));
        const saved = units.map((u) => u.el.style.display);
        units.forEach((u) => {
          if (!keep.has(u.el)) u.el.style.display = "none";
        });
        const xhtml = new XMLSerializer().serializeToString(doc.documentElement);
        units.forEach((u, k) => (u.el.style.display = saved[k]));

        const canvas = await drawSnapshot(xhtml, width, pageHeight, scale);
        if (pages.length > 1) {
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = "#666";
          ctx.font = "10px sans-serif";
          ctx.textAlign = "right";
          ctx.fillText(`Trang ${i + 1}/${pages.length}`, width - margin, pageHeight - margin / 2);
        }
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/png")
        );
        if (!blob) throw new Error("Không chụp được bản in");
        const name = pages.length > 1 ? `${fileName}-${i + 1}.png` : `${fileName}.png`;
        files.push(new File([blob], name, { type: "image/png" }));
      }
      return files;
    }
  );
}

/**
 * In mẫu giấy cuộn ra máy in nhiệt Bluetooth: chụp phiếu thành ảnh đúng số
 * điểm của đầu in (8 điểm/mm) rồi gửi lệnh ESC/POS. Trang rộng bằng vùng in
 * của khổ mẫu, lề 1,5 mm (giống app). Mẫu hẹp hơn đầu in → giữ cỡ, đặt giữa;
 * rộng hơn → thu nhỏ cho vừa.
 */
async function printThermal(
  content: string,
  paper: Paper,
  printer: ThermalPrinter
): Promise<{ confirmed: boolean }> {
  const head = thermalHead(printer);
  const own = rollPrintableWidth(paper.width);
  const pageMm = Math.max(own, head.widthMm);
  const width = Math.round(pageMm * MM_TO_PX);
  const padding = { x: 1.5 + (pageMm - own) / 2, y: paper.marginY };
  const canvas = await withSnapshotFrame(content, width, padding, (doc) =>
    drawSnapshot(
      new XMLSerializer().serializeToString(doc.documentElement),
      width,
      doc.documentElement.scrollHeight,
      head.dots / width
    )
  );
  const image = canvasToMono(canvas);
  if (!image.height) throw new Error("Phiếu in trống");
  return sendToThermalPrinter(escPosRaster(image));
}

/** Phiếu in thử: kiểm tra máy in đã nối và đúng khổ (khung cách đều hai mép). */
export async function printThermalTest(
  printer: ThermalPrinter
): Promise<{ confirmed: boolean }> {
  const head = thermalHead(printer);
  const time = new Date().toLocaleString("vi-VN");
  const content = `
    <div style="border:1px solid #000;padding:6px;text-align:center">
      <div style="font-size:16px;font-weight:700">IN THỬ</div>
      <div>Máy in Bluetooth · giấy ${printer.paper} mm</div>
      <div style="font-size:11px">Vùng in ${head.widthMm} mm · ${time}</div>
    </div>
    <div style="margin-top:6px;font-size:11px">Khung cách đều hai mép giấy là đúng khổ.</div>`;
  return printThermal(content, parsePaper(`K${printer.paper}`), printer);
}
