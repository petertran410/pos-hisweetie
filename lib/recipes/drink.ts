/**
 * Màu và lớp nước của hình minh họa ly (components/recipes/DrinkArt.tsx), suy từ
 * tên công thức / nguyên liệu. Dùng khi công thức chưa có ảnh.
 */

export type Vessel = "glass" | "jar" | "jelly" | "foam";

export interface DrinkLayer {
  color: string;
  /** Phần của ly, tổng các lớp = 1. Lớp đầu nằm dưới đáy. */
  share: number;
  /** Vị trí nguyên liệu trong công thức (khi vẽ từ danh sách nguyên liệu). */
  source?: number;
}

/** Từ khóa → màu. Xếp từ cụ thể tới chung: gặp từ nào trước lấy từ đó. */
const FLAVORS: Array<[string, string]> = [
  ["đào vàng", "#f6a94a"],
  ["bạch đào", "#f7c0b2"],
  ["đào", "#f59a83"],
  ["quất hồng bì", "#dd9a3c"],
  ["hồng bì", "#dd9a3c"],
  ["ổi hồng", "#f0718a"],
  ["ổi", "#f0718a"],
  ["bưởi hồng", "#f47c70"],
  ["bưởi", "#f47c70"],
  ["quả hồng", "#ee7b30"],
  ["nho xanh", "#a8c95a"],
  ["nho", "#7a4a8c"],
  ["dâu tằm", "#6c2347"],
  ["tằm", "#6c2347"],
  ["dâu", "#e2445c"],
  ["việt quất", "#50569f"],
  ["thanh mai", "#b52a4a"],
  ["lựu", "#c62f45"],
  ["mận", "#a8324e"],
  ["xí muội", "#a5524a"],
  ["muội", "#a5524a"],
  ["xoài xanh", "#c3cf55"],
  ["xoài", "#f9b233"],
  ["chanh leo", "#f0a51e"],
  ["chanh dây", "#f0a51e"],
  ["quế hoa", "#e9b44a"],
  ["hoa mộc", "#e9b44a"],
  ["kiwi", "#8fb93e"],
  ["táo", "#b5cb58"],
  ["dưa hấu", "#ea5160"],
  ["dưa lưới", "#f2b06d"],
  ["lá dứa", "#7fb468"],
  ["dứa", "#f6cb45"],
  ["thơm", "#f6cb45"],
  ["nhiệt đới", "#f79a3e"],
  ["yuzu", "#f5cf4f"],
  ["thanh yên", "#efd45c"],
  ["kumquat", "#f3982f"],
  ["quýt", "#f3892b"],
  ["cam", "#f5932f"],
  ["quất", "#f0a93a"],
  ["tắc", "#f0a93a"],
  ["mơ", "#eda34a"],
  ["me", "#9a5a30"],
  ["gừng", "#dfb35c"],
  ["măng cục", "#f0dde0"],
  ["vải", "#f3c6cd"],
  ["lệ chi", "#f3c6cd"],
  ["nhãn", "#e8c98b"],
  ["lê", "#e3dc96"],
  ["hoa hồng", "#ea7f9a"],
  ["sakura", "#f4aabd"],
  ["anh đào", "#f4aabd"],
  ["khoai môn", "#ab94cd"],
  ["matcha", "#8aa84c"],
  ["dẻ cười", "#b7c274"],
  ["dẻ", "#c9a270"],
  ["dừa", "#f4eedd"],
  ["cà chua", "#e4553f"],
  ["sầu riêng", "#f2dc84"],
  ["mướp đắng", "#a3bf62"],
  ["khổ qua", "#a3bf62"],
  ["chanh", "#dfe07a"],
  ["sả", "#d9d98c"],
  ["cúc", "#f1cc55"],
  ["mật ong", "#e5a52f"],
];

const TEAS: Array<[string, string]> = [
  ["đại hồng bào", "#99501f"],
  ["kombucha", "#d99b4a"],
  ["hồng trà", "#a94a22"],
  ["nướng", "#a8662a"],
  ["đậm vị", "#a8662a"],
  ["phân vịt", "#c28433"],
  ["gạo rang", "#c69a4e"],
  ["ô long", "#cf9640"],
  ["olong", "#cf9640"],
  ["oolong", "#cf9640"],
  ["thiết quan âm", "#cda24a"],
  ["long tỉnh", "#cbc76d"],
  ["shan", "#d3b45a"],
  ["xanh", "#d3cf7c"],
  ["nhài", "#d3cf7c"],
  ["sen", "#d9c77a"],
];

const MILKS: Array<[string, string]> = [
  ["foam", "#fffaf0"],
  ["cheese", "#fff5dc"],
  ["whipping", "#fffaf0"],
  ["sữa", "#f8f1e4"],
  ["yakult", "#f7e3c9"],
  ["latte", "#f8f1e4"],
];

const TEA_DEFAULT = "#ddb75c";
const WATER = "#dcebe6";
/** Tên không gợi được màu: chọn cố định theo tên để mỗi món vẫn khác nhau. */
const FALLBACK = ["#f59a83", "#f6cb45", "#e9b44a", "#ea7f9a", "#a8c95a", "#f3892b"];

const words = (value: string) =>
  ` ${value.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Các màu khớp trong tên, theo thứ tự xuất hiện; từ đã khớp thì không khớp lại. */
function matchAll(name: string, table: Array<[string, string]>) {
  let text = words(name);
  const found: Array<{ at: number; color: string }> = [];
  for (const [key, color] of table) {
    const at = text.indexOf(` ${key} `);
    if (at < 0) continue;
    found.push({ at, color });
    text = `${text.slice(0, at + 1)}${"_".repeat(key.length)}${text.slice(at + 1 + key.length)}`;
  }
  return found.sort((a, b) => a.at - b.at).map((item) => item.color);
}

const has = (name: string, ...keys: string[]) => {
  const text = words(name);
  return keys.some((key) => text.includes(` ${key} `));
};

export function vesselOf(categoryName?: string | null, name = ""): Vessel {
  const label = `${categoryName ?? ""} ${categoryName ? "" : name}`;
  if (has(label, "ủ lạnh")) return "jar";
  if (has(label, "thạch")) return "jelly";
  if (has(label, "foam")) return "foam";
  return "glass";
}

/** Lớp nước đoán từ tên món (danh sách chưa có nguyên liệu). */
export function layersFromName(name: string, vessel: Vessel): DrinkLayer[] {
  const flavors = matchAll(name, FLAVORS);
  if (vessel === "jar") {
    const tea = matchAll(name, TEAS)[0] ?? TEA_DEFAULT;
    return [{ color: tea, share: 1 }];
  }
  if (vessel === "jelly" || vessel === "foam") {
    return [{ color: flavors[0] ?? (vessel === "foam" ? "#f3e6c8" : "#cfe6e6"), share: 1 }];
  }
  if (!flavors.length) {
    const seed = [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    flavors.push(FALLBACK[seed % FALLBACK.length]);
  }
  const top = matchAll(name, MILKS)[0] ?? matchAll(name, TEAS)[0] ?? TEA_DEFAULT;
  return flavors.length > 1
    ? [
        { color: flavors[0], share: 0.32 },
        { color: flavors[1], share: 0.26 },
        { color: top, share: 0.42 },
      ]
    : [
        { color: flavors[0], share: 0.46 },
        { color: top, share: 0.54 },
      ];
}

interface LayerIngredient {
  name: string;
  quantity: number;
  unit: string | null;
}

/** Màu + thứ tự nặng nhẹ của một nguyên liệu; null khi không thành lớp nước (đá, lát quả...). */
function ingredientLayer({ name, quantity, unit }: LayerIngredient) {
  if (!(quantity > 0) || ["lát", "quả", "tép"].includes(unit?.toLowerCase() ?? "")) return null;
  // Đá, đường tan trong ly: không thành lớp riêng
  if (has(name, "đá", "đường")) return null;
  if (has(name, "foam", "whipping", "cheese")) return { rank: 4, color: matchAll(name, MILKS)[0] ?? "#fffaf0" };
  if (has(name, "sữa", "yakult")) return { rank: 3, color: has(name, "dừa") ? "#f4eedd" : "#f8f1e4" };
  if (has(name, "trà", "olong", "ô long", "kombucha")) return { rank: 2, color: matchAll(name, TEAS)[0] ?? TEA_DEFAULT };
  const flavor = matchAll(name, FLAVORS)[0];
  if (flavor) return { rank: has(name, "mứt", "siro", "sốt") ? 0 : 1, color: flavor };
  return { rank: 2, color: WATER };
}

/** Lớp nước theo định lượng thật: mứt/siro dưới đáy, trà ở giữa, sữa và foam trên cùng. */
export function layersFromIngredients(ingredients: LayerIngredient[]): DrinkLayer[] {
  const rows = ingredients
    .map((item, source) => ({ ...ingredientLayer(item), quantity: item.quantity, source }))
    .filter((row): row is { rank: number; color: string; quantity: number; source: number } => row.color !== undefined)
    .sort((a, b) => a.rank - b.rank);
  const total = rows.reduce((sum, row) => sum + row.quantity, 0);
  if (!total) return [];
  // Lớp quá mỏng vẫn phải nhìn thấy
  const raw = rows.map((row) => Math.max(row.quantity / total, 0.06));
  const sum = raw.reduce((a, b) => a + b, 0);
  return rows.map((row, index) => ({ color: row.color, share: raw[index] / sum, source: row.source }));
}

/** Màu miếng quả cài miệng ly; null khi món không có họ cam chanh. */
export function garnishOf(name: string): string | null {
  if (has(name, "quýt", "cam", "kumquat", "quất")) return "#f3892b";
  if (has(name, "bưởi")) return "#f47c70";
  if (has(name, "chanh leo", "chanh dây")) return null;
  if (has(name, "yuzu", "chanh")) return "#e3d44e";
  return null;
}

/** Bỏ tên nhóm lặp ở đầu: "Trà trái cây - Trà Lựu" trong nhóm Trà trái cây → "Trà Lựu". */
export function recipeDisplayName(name: string, categoryName?: string | null) {
  const prefix = categoryName ? `${categoryName} - ` : "";
  return prefix && name.toLowerCase().startsWith(prefix.toLowerCase()) ? name.slice(prefix.length).trim() || name : name;
}

/** Tên hàng → tên dễ đọc cho khách: tách thương hiệu và cỡ gói, bỏ quy cách đóng thùng. */
export function ingredientDisplayName(name: string): { name: string; pack: string | null } {
  const text = name.replace(/\s*\([^)]*thùng[^)]*\)/gi, "").replace(/\s+/g, " ").trim();
  const match = /^(gấu lermao|trà phượng hoàng)\s*-\s*(.+)$/i.exec(text);
  if (!match) return { name: text, pack: null };
  const brand = /lermao/i.test(match[1]) ? "LerMao" : "Trà Phượng Hoàng";
  const size = /^(.+?)\s+(\d+(?:[.,]\d+)?\s*(?:kg|gr|g|ml|lít))$/i.exec(match[2]);
  return size ? { name: size[1], pack: `${brand} ${size[2]}` } : { name: match[2], pack: brand };
}
