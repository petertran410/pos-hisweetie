import type { Editor as TinyMCEEditor } from "tinymce";

/**
 * Ẩn / hiện từng cạnh đường kẻ của ô bảng trong trình sửa mẫu in, giống nút
 * "Đường viền" của Word: cạnh trên / dưới / trái / phải của vùng ô đang chọn
 * và các đường kẻ bên trong vùng đó.
 *
 * Bảng mẫu in dùng `border-collapse: collapse`, nên hai ô kề nhau chung một
 * đường kẻ. Ẩn bằng `border-<cạnh>-style: hidden` (trong collapse, `hidden`
 * thắng viền của ô bên cạnh) nên chỉ cần sửa ô đang chọn; hiện lại thì gỡ
 * `hidden` ở cả hai phía của đường kẻ.
 *
 * Dòng hàng hóa (có biến như {Ten_Hang_Hoa}) trong mẫu chỉ có 1 `<tr>`, khi in
 * được nhân lên theo số hàng (backend replaceItemVariables), nên:
 * - Cạnh trên / dưới của dòng đó ở mép bảng: ẩn bằng viền của `<table>`, không
 *   đụng vào ô — ẩn ở ô thì mất luôn đường kẻ giữa các dòng hàng.
 * - "Kẻ ngang giữa các dòng hàng": cạnh dưới của ô gặp cạnh trên của chính nó
 *   ở dòng nhân kế tiếp. Ẩn bằng `none` ở cả 2 cạnh (không dùng `hidden`) để
 *   đường kẻ với dòng tiêu đề và khung bảng vẫn giữ.
 */

type Side = "top" | "right" | "bottom" | "left";
type Cell = HTMLTableCellElement;
type Group = Side | "insideH" | "insideV";

/** Tên biến của dòng hàng hóa (vd Ten_Hang_Hoa) để nhận ra dòng được nhân lên khi in. */
export type ItemKeysGetter = () => ReadonlySet<string>;

const SIDES: Side[] = ["top", "bottom", "left", "right"];

const OPPOSITE: Record<Side, Side> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};

const GROUPS: { key: Group; text: string }[] = [
  { key: "top", text: "Cạnh trên" },
  { key: "bottom", text: "Cạnh dưới" },
  { key: "left", text: "Cạnh trái" },
  { key: "right", text: "Cạnh phải" },
  { key: "insideH", text: "Kẻ ngang bên trong" },
  { key: "insideV", text: "Kẻ dọc bên trong" },
];

/**
 * Một đường kẻ: cạnh `side` của `cell`, chung với cạnh đối diện của `neighbours`.
 * - `edge`: cạnh trên / dưới của dòng hàng hóa nằm ở mép bảng.
 * - `repeat`: đường kẻ giữa 2 dòng hàng hóa khi in (`neighbours` = chính ô đó).
 */
interface Line {
  cell: Cell;
  side: Side;
  neighbours: Cell[];
  kind?: "edge" | "repeat";
}

interface Box {
  r0: number;
  r1: number;
  c0: number;
  c1: number;
}

const styleProp = (side: Side) => `border-${side}-style`;

/** Cạnh đã ẩn hẳn (hidden thắng viền của ô bên cạnh). Dùng cho cả ô và `<table>`. */
const isHidden = (el: HTMLElement, side: Side) =>
  el.style.getPropertyValue(styleProp(side)) === "hidden";

/** Khung ngoài cả bảng đang ẩn. */
const frameHidden = (table: HTMLTableElement | null) =>
  !!table && SIDES.every((side) => isHidden(table, side));

const isItemRow = (cell: Cell, keys: ReadonlySet<string>) => {
  const html = cell.parentElement?.innerHTML ?? "";
  for (const key of keys) if (html.includes(`{${key}}`)) return true;
  return false;
};

/** Lưới vị trí của bảng: ô gộp (rowspan/colspan) chiếm nhiều vị trí. */
function tableGrid(table: HTMLTableElement): Cell[][] {
  const rows = Array.from(table.rows);
  const grid: Cell[][] = rows.map(() => []);
  rows.forEach((row, r) => {
    let c = 0;
    for (const cell of Array.from(row.cells)) {
      while (grid[r][c]) c++;
      const rowSpan = Math.max(1, cell.rowSpan || 1);
      const colSpan = Math.max(1, cell.colSpan || 1);
      for (let i = 0; i < rowSpan && r + i < rows.length; i++) {
        for (let j = 0; j < colSpan; j++) grid[r + i][c + j] = cell;
      }
      c += colSpan;
    }
  });
  return grid;
}

function boxOf(grid: Cell[][], cell: Cell): Box | null {
  let box: Box | null = null;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== cell) continue;
      if (!box) box = { r0: r, r1: r, c0: c, c1: c };
      else {
        box.r1 = Math.max(box.r1, r);
        box.c1 = Math.max(box.c1, c);
      }
    }
  }
  return box;
}

/** Các ô nằm sát cạnh `side` của ô (không tính chính nó). */
function neighboursOf(grid: Cell[][], box: Box, side: Side): Cell[] {
  const found = new Set<Cell>();
  if (side === "top" || side === "bottom") {
    const r = side === "top" ? box.r0 - 1 : box.r1 + 1;
    for (let c = box.c0; c <= box.c1; c++) {
      const x = grid[r]?.[c];
      if (x) found.add(x);
    }
  } else {
    const c = side === "left" ? box.c0 - 1 : box.c1 + 1;
    for (let r = box.r0; r <= box.r1; r++) {
      const x = grid[r]?.[c];
      if (x) found.add(x);
    }
  }
  return Array.from(found);
}

/** Đường kẻ ở mép ngoài bảng (cạnh không có ô bên cạnh); `only`: chỉ 1 mép. */
function edgeLines(table: HTMLTableElement, only?: Side): Line[] {
  const grid = tableGrid(table);
  const lines: Line[] = [];
  for (const cell of new Set(grid.flat())) {
    const box = boxOf(grid, cell);
    if (!box) continue;
    for (const side of only ? [only] : SIDES) {
      if (!neighboursOf(grid, box, side).length) lines.push({ cell, side, neighbours: [] });
    }
  }
  return lines;
}

/** Ô đang chọn: vùng kéo chọn nhiều ô, hoặc ô đang có con trỏ. Chỉ lấy trong 1 bảng. */
function selectedCells(editor: TinyMCEEditor): Cell[] {
  let cells = editor.dom.select<Cell>("td[data-mce-selected],th[data-mce-selected]");
  if (!cells.length) {
    const cell = editor.dom.getParent(editor.selection.getStart(), "td,th");
    cells = cell ? [cell as Cell] : [];
  }
  const table = cells[0]?.closest("table");
  return cells.filter((c) => c.closest("table") === table);
}

/** Các đường kẻ của vùng chọn, chia theo nhóm cạnh. */
function linesOf(editor: TinyMCEEditor, itemKeys: ItemKeysGetter): Record<Group, Line[]> {
  const lines: Record<Group, Line[]> = {
    top: [],
    bottom: [],
    left: [],
    right: [],
    insideH: [],
    insideV: [],
  };
  const cells = selectedCells(editor);
  const table = cells[0]?.closest("table");
  if (!table) return lines;
  const grid = tableGrid(table);
  const selected = new Set(cells);
  const keys = itemKeys();
  for (const cell of cells) {
    const box = boxOf(grid, cell);
    if (!box) continue;
    const item = isItemRow(cell, keys);
    for (const side of SIDES) {
      const neighbours = neighboursOf(grid, box, side);
      const inside = neighbours.length > 0 && neighbours.every((n) => selected.has(n));
      if (!inside) {
        const edge = item && !neighbours.length && (side === "top" || side === "bottom");
        lines[side].push({ cell, side, neighbours, kind: edge ? "edge" : undefined });
      }
      // Đường kẻ bên trong: chỉ lấy 1 lần, từ ô phía trên / bên trái.
      else if (side === "bottom") lines.insideH.push({ cell, side, neighbours });
      else if (side === "right") lines.insideV.push({ cell, side, neighbours });
    }
    if (item) lines.insideH.push({ cell, side: "bottom", neighbours: [cell], kind: "repeat" });
  }
  return lines;
}

/**
 * Bảng không viền: TinyMCE tự vẽ nét đứt mờ để dễ soạn, nhưng khi in không có
 * đường kẻ (giống selector "visual aid" trong CSS của TinyMCE).
 */
const borderlessTable = (table: HTMLTableElement | null) =>
  !!table &&
  (!table.hasAttribute("border") ||
    table.getAttribute("border") === "0" ||
    /border-width:\s*0px/.test(table.getAttribute("style") || ""));

/** Kiểu viền tính được có vẽ ra không. */
function computedDraws(el: HTMLElement, side: Side): boolean {
  const computed = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (!computed) return false;
  const s = computed.getPropertyValue(styleProp(side));
  return s !== "none" && s !== "hidden" && parseFloat(computed.getPropertyValue(`border-${side}-width`)) > 0;
}

/** Ô tự có kẻ cạnh `side` khi in (chưa tính ô bên cạnh). */
function drawsSide(cell: Cell, side: Side): boolean {
  const style = cell.style.getPropertyValue(styleProp(side));
  const width = cell.style.getPropertyValue(`border-${side}-width`);
  if (style === "hidden" || style === "none" || parseFloat(width) === 0) return false;
  if (style) return true;
  if (borderlessTable(cell.closest("table"))) return false;
  return computedDraws(cell, side);
}

/** Khung `<table>` tự có kẻ mép `side` khi in. */
const tableDraws = (table: HTMLTableElement, side: Side) =>
  !isHidden(table, side) && !borderlessTable(table) && computedDraws(table, side);

function lineVisible({ cell, side, neighbours }: Line): boolean {
  const other = OPPOSITE[side];
  if (isHidden(cell, side) || neighbours.some((n) => isHidden(n, other))) return false;
  if (!neighbours.length) {
    const table = cell.closest("table");
    if (!table || isHidden(table, side)) return false;
    return drawsSide(cell, side) || tableDraws(table, side);
  }
  return drawsSide(cell, side) || neighbours.some((n) => drawsSide(n, other));
}

/** Ẩn / hiện các mép của khung `<table>` (giữ nguyên kiểu viền các mép khác). */
function setTableSides(editor: TinyMCEEditor, table: HTMLTableElement, sides: Side[], hidden: boolean) {
  const next = {} as Record<Side, string>;
  for (const side of SIDES) {
    const current = table.style.getPropertyValue(styleProp(side));
    next[side] = !sides.includes(side) ? current : hidden ? "hidden" : current === "hidden" ? "" : current;
  }
  editor.dom.setStyle(table, "border-style", "");
  for (const side of SIDES) editor.dom.setStyle(table, styleProp(side), next[side]);
}

function hideLine(editor: TinyMCEEditor, line: Line) {
  const { cell, side, kind } = line;
  const table = cell.closest("table");
  if (kind === "edge" && table) {
    setTableSides(editor, table, [side], true);
  } else if (kind === "repeat") {
    for (const s of ["top", "bottom"] as Side[]) {
      if (!isHidden(cell, s)) editor.dom.setStyle(cell, styleProp(s), "none");
    }
  } else {
    editor.dom.setStyle(cell, styleProp(side), "hidden");
  }
}

function showLine(editor: TinyMCEEditor, line: Line) {
  const { cell, side, neighbours, kind } = line;
  const other = OPPOSITE[side];
  const table = cell.closest("table");
  if (kind === "repeat") {
    for (const s of ["top", "bottom"] as Side[]) {
      const v = cell.style.getPropertyValue(styleProp(s));
      if (v === "hidden" || v === "none") editor.dom.setStyle(cell, styleProp(s), "");
    }
  } else {
    if (!neighbours.length && table && isHidden(table, side)) {
      setTableSides(editor, table, [side], false);
      // Ô thường: hiện lại mép bảng nhưng giữ ẩn phần mép của các ô khác.
      if (kind !== "edge") {
        for (const l of edgeLines(table, side)) {
          if (l.cell !== cell) editor.dom.setStyle(l.cell, styleProp(side), "hidden");
        }
      }
    }
    if (isHidden(cell, side)) editor.dom.setStyle(cell, styleProp(side), "");
    for (const n of neighbours) {
      if (isHidden(n, other)) editor.dom.setStyle(n, styleProp(other), "");
    }
  }
  if (lineVisible(line)) return;
  // Bảng không viền (hoặc ô chưa có viền): kẻ nét liền 1px màu đen.
  editor.dom.setStyle(cell, styleProp(side), "solid");
  if (!(parseFloat(cell.style.getPropertyValue(`border-${side}-width`)) > 0)) {
    editor.dom.setStyle(cell, `border-${side}-width`, "1px");
  }
  if (!cell.style.getPropertyValue(`border-${side}-color`)) {
    editor.dom.setStyle(cell, `border-${side}-color`, "#000000");
  }
}

function setLines(editor: TinyMCEEditor, lines: Line[], visible: boolean) {
  editor.undoManager.transact(() => {
    for (const line of lines) (visible ? showLine : hideLine)(editor, line);
  });
  editor.nodeChanged();
}

function setFrameHidden(editor: TinyMCEEditor, table: HTMLTableElement, hidden: boolean) {
  editor.undoManager.transact(() => {
    setTableSides(editor, table, SIDES, hidden);
    if (!hidden) {
      // Gỡ luôn các cạnh mép ngoài đã ẩn lẻ để khung hiện đủ.
      for (const l of edgeLines(table)) {
        if (isHidden(l.cell, l.side)) editor.dom.setStyle(l.cell, styleProp(l.side), "");
      }
    }
  });
  editor.nodeChanged();
}

function menuItems(editor: TinyMCEEditor, itemKeys: ItemKeysGetter) {
  const lines = linesOf(editor, itemKeys);
  const all = Object.values(lines).flat();
  const table = selectedCells(editor)[0]?.closest("table") ?? null;
  const frameOff = frameHidden(table);
  const onlyRepeat = lines.insideH.length > 0 && lines.insideH.every((l) => l.kind === "repeat");
  return [
    ...GROUPS.map(({ key, text }) => {
      const group = lines[key];
      const active = group.length > 0 && group.every(lineVisible);
      return {
        type: "togglemenuitem" as const,
        text: key === "insideH" && onlyRepeat ? "Kẻ ngang giữa các dòng hàng" : text,
        active,
        enabled: group.length > 0,
        onAction: () => setLines(editor, group, !active),
      };
    }),
    { type: "separator" as const },
    {
      type: "menuitem" as const,
      text: "Hiện tất cả đường kẻ",
      enabled: all.length > 0,
      onAction: () => setLines(editor, all, true),
    },
    {
      type: "menuitem" as const,
      text: "Ẩn tất cả đường kẻ",
      enabled: all.length > 0,
      onAction: () => setLines(editor, all, false),
    },
    { type: "separator" as const },
    {
      type: "menuitem" as const,
      text: frameOff ? "Hiện lại khung ngoài của bảng" : "Ẩn khung ngoài của bảng",
      enabled: !!table,
      onAction: () => table && setFrameHidden(editor, table, !frameOff),
    },
  ];
}

/**
 * Nút "Đường kẻ ô" trên thanh công cụ (`cellborders`) và mục cùng tên trong
 * menu chuột phải khi bấm vào ô bảng. Gọi trong `setup` của TinyMCE.
 */
export function registerCellBorderTools(editor: TinyMCEEditor, itemKeys: ItemKeysGetter) {
  editor.ui.registry.addMenuButton("cellborders", {
    icon: "border-style",
    tooltip: "Đường kẻ ô: ẩn / hiện từng cạnh",
    fetch: (done) => done(menuItems(editor, itemKeys)),
    onSetup: (api) => {
      const update = () => api.setEnabled(selectedCells(editor).length > 0);
      update();
      editor.on("NodeChange", update);
      return () => editor.off("NodeChange", update);
    },
  });
  editor.ui.registry.addNestedMenuItem("cellborders", {
    text: "Đường kẻ ô",
    icon: "border-style",
    getSubmenuItems: () => menuItems(editor, itemKeys),
  });
  editor.ui.registry.addContextMenu("cellborders", {
    update: (element) => (editor.dom.getParent(element, "td,th") ? "cellborders" : ""),
  });
}
