/**
 * In thẳng ra máy in nhiệt Bluetooth (vd dPosDM01) từ Chrome/Edge trên máy tính,
 * không qua hộp thoại in (macOS/Windows không có driver cho máy in nhiệt mini).
 *
 * Máy in đã ghép đôi Bluetooth hiện thành cổng nối tiếp (macOS: /dev/cu.<tên>),
 * trang web mở cổng đó bằng Web Serial rồi gửi lệnh ESC/POS: ảnh đen trắng
 * `GS v 0`, giống module Android (pos-hisweetie-mobile/modules/bt-printer).
 *
 * Cài trên từng trình duyệt: cổng được cấp quyền + khổ giấy lưu ở localStorage.
 */

/** Web Serial (chỉ phần dùng tới; TypeScript chưa có sẵn kiểu). */
interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  forget?: () => Promise<void>;
  readonly readable: ReadableStream<Uint8Array> | null;
  readonly writable: WritableStream<Uint8Array> | null;
}
interface SerialLike {
  getPorts(): Promise<SerialPortLike[]>;
  requestPort(options?: object): Promise<SerialPortLike>;
}

/** Khổ giấy cuộn của máy in (mm) → bề ngang đầu in (mm). */
export const THERMAL_WIDTH_MM = { 58: 48, 80: 72 } as const;
export type ThermalPaper = keyof typeof THERMAL_WIDTH_MM;
/** Đầu in 203 dpi = 8 điểm/mm. */
const DOTS_PER_MM = 8;

export interface ThermalPrinter {
  paper: ThermalPaper;
}

const STORAGE_KEY = "thermal-printer";
const CHANGE_EVENT = "thermal-printer-change";

function serial(): SerialLike | null {
  if (typeof navigator === "undefined") return null;
  return (navigator as Navigator & { serial?: SerialLike }).serial ?? null;
}

/** Trình duyệt in thẳng được (Chrome/Edge máy tính, trang https hoặc localhost). */
export function thermalSupported(): boolean {
  return serial() !== null;
}

/** Máy in đã cài trên trình duyệt này; null = chưa cài (in qua hộp thoại như cũ). */
export function getThermalPrinter(): ThermalPrinter | null {
  if (!thermalSupported()) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return saved?.paper === 58 || saved?.paper === 80 ? { paper: saved.paper } : null;
  } catch {
    return null;
  }
}

function save(printer: ThermalPrinter | null) {
  if (printer) localStorage.setItem(STORAGE_KEY, JSON.stringify(printer));
  else localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Theo dõi thay đổi cài đặt (cùng tab và tab khác). */
export function subscribeThermalPrinter(onChange: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && onChange();
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Bề ngang đầu in (mm) và số điểm mỗi hàng của máy in. */
export function thermalHead(printer: ThermalPrinter): { widthMm: number; dots: number } {
  const widthMm = THERMAL_WIDTH_MM[printer.paper];
  return { widthMm, dots: widthMm * DOTS_PER_MM };
}

/**
 * Chọn cổng của máy in (hộp chọn của trình duyệt, cần bấm nút) rồi lưu khổ giấy.
 * Chỉ giữ 1 cổng được cấp quyền, để lần in sau biết in ra đâu.
 * Trả về false khi người dùng đóng hộp chọn.
 */
export async function connectThermalPrinter(paper: ThermalPaper): Promise<boolean> {
  const api = serial();
  if (!api) throw new Error("Trình duyệt này không in thẳng được. Hãy dùng Chrome hoặc Edge trên máy tính.");
  let port: SerialPortLike;
  try {
    port = await api.requestPort();
  } catch (error) {
    if ((error as Error)?.name === "NotFoundError") return false; // đóng hộp chọn
    throw error;
  }
  await closeSession();
  for (const other of await api.getPorts()) {
    if (other !== port) await other.forget?.().catch(() => undefined);
  }
  save({ paper });
  return true;
}

/** Đổi khổ giấy, giữ cổng đã chọn. */
export function setThermalPaper(paper: ThermalPaper): void {
  if (getThermalPrinter()) save({ paper });
}

/** Ngắt: bỏ quyền dùng cổng và cài đặt; in lại qua hộp thoại như cũ. */
export async function disconnectThermalPrinter(): Promise<void> {
  const api = serial();
  await closeSession();
  for (const port of (await api?.getPorts()) ?? []) {
    await port.forget?.().catch(() => undefined);
  }
  save(null);
}

// ---------- Ảnh → lệnh ESC/POS (giống EscPos.kt của app Android) ----------

/** Ảnh 1 bit/điểm: mỗi hàng `bytesPerRow` byte, bit cao = điểm bên trái, 1 = in đen. */
export interface MonoImage {
  data: Uint8Array;
  bytesPerRow: number;
  height: number;
}

/** Điểm sáng hơn mức này in trắng; chữ khử răng cưa (xám) vẫn ra đen cho rõ. */
const THRESHOLD = 160;
/** Số hàng điểm mỗi lệnh ảnh: nhỏ để máy in rẻ (bộ đệm ít) không in rác. */
const BAND_ROWS = 64;

/** Canvas → ảnh đen trắng, bỏ phần trắng đầu và cuối cho đỡ tốn giấy. */
export function canvasToMono(canvas: HTMLCanvasElement): MonoImage {
  const { width, height } = canvas;
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
  const bytesPerRow = Math.ceil(width / 8);
  const data = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const luma = (pixels[i] * 299 + pixels[i + 1] * 587 + pixels[i + 2] * 114) / 1000;
      if (luma < THRESHOLD) data[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  const blank = (row: number) =>
    data.subarray(row * bytesPerRow, (row + 1) * bytesPerRow).every((b) => b === 0);
  let top = 0;
  while (top < height && blank(top)) top++;
  let bottom = height;
  while (bottom > top && blank(bottom - 1)) bottom--;
  return {
    data: data.slice(top * bytesPerRow, bottom * bytesPerRow),
    bytesPerRow,
    height: bottom - top,
  };
}

/** Khởi động máy in, gửi ảnh theo từng dải (`GS v 0`), đẩy giấy qua dao xé rồi cắt. */
export function escPosRaster(img: MonoImage): Uint8Array {
  const out: Uint8Array[] = [Uint8Array.from([0x1b, 0x40])]; // ESC @
  const header = (rows: number) => [
    0x1d, 0x76, 0x30, 0x00, // GS v 0, cỡ thường
    img.bytesPerRow & 0xff, (img.bytesPerRow >> 8) & 0xff,
    rows & 0xff, (rows >> 8) & 0xff,
  ];
  for (let y = 0; y < img.height; y += BAND_ROWS) {
    const rows = Math.min(BAND_ROWS, img.height - y);
    out.push(Uint8Array.from(header(rows)));
    out.push(img.data.subarray(y * img.bytesPerRow, (y + rows) * img.bytesPerRow));
  }
  out.push(Uint8Array.from([0x1b, 0x64, 0x04])); // ESC d 4: đẩy 4 dòng
  out.push(Uint8Array.from([0x1d, 0x56, 0x42, 0x00])); // GS V B 0: cắt (máy không dao bỏ qua)
  const bytes = new Uint8Array(out.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of out) {
    bytes.set(p, offset);
    offset += p.length;
  }
  return bytes;
}

// ---------- Gửi ra cổng ----------
//
// macOS chỉ nối Bluetooth tới máy in khi có chương trình mở cổng, mất ~4–6 s,
// và nhận trước ~16 KB vào bộ đệm, báo "đã gửi" dù chưa nối. Máy in tắt hoặc
// đang nối điện thoại thì mở cổng có thể treo lâu. Vì vậy:
// - mở cổng có giới hạn thời gian;
// - hỏi trạng thái máy in (DLE EOT 1, không in gì): có trả lời = đã nối thật;
// - giữ cổng mở một lúc sau khi in (đóng sớm thì phần còn trong bộ đệm bị bỏ),
//   phiếu kế tiếp (vd phiếu giao hàng ngay sau hóa đơn) in luôn, khỏi nối lại.

const WRITE_CHUNK = 4096;
const OPEN_TIMEOUT_MS = 20_000;
const STATUS_TIMEOUT_MS = 12_000;
const WRITE_TIMEOUT_MS = 30_000;
/** Giữ cổng mở sau lần in cuối (ít nhất), đủ để nối + gửi hết phiếu. */
const KEEP_OPEN_MS = 30_000;

class TimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

const NOT_REACHABLE =
  "Không nối được máy in. Kiểm tra máy in đã bật và không đang nối với điện thoại khác";

function portError(error: unknown): Error {
  if (error instanceof TimeoutError) return error;
  const name = (error as Error)?.name;
  if (name === "InvalidStateError") return new Error("Cổng máy in đang bận, thử lại sau giây lát");
  if (name === "NetworkError") return new Error(NOT_REACHABLE);
  return error instanceof Error ? error : new Error(String(error));
}

/** Cổng đang mở: `confirmed` = máy in đã trả lời (chắc chắn đã nối). */
let session: { port: SerialPortLike; confirmed: boolean; closeTimer?: ReturnType<typeof setTimeout> } | null =
  null;
/** Mỗi lúc một lệnh in; lệnh sau chờ lệnh trước. */
let queue: Promise<unknown> = Promise.resolve();

async function closeSession(): Promise<void> {
  const current = session;
  session = null;
  if (!current) return;
  clearTimeout(current.closeTimer);
  await current.port.close().catch(() => undefined);
}

async function write(port: SerialPortLike, bytes: Uint8Array): Promise<void> {
  const writer = port.writable!.getWriter();
  try {
    for (let offset = 0; offset < bytes.length; offset += WRITE_CHUNK) {
      await withTimeout(
        writer.write(bytes.subarray(offset, offset + WRITE_CHUNK)),
        WRITE_TIMEOUT_MS,
        "Máy in không nhận dữ liệu (mất kết nối?)"
      );
    }
  } finally {
    writer.releaseLock();
  }
}

/** Hỏi trạng thái tức thời (DLE EOT 1); máy in trả 1 byte, không in gì. */
async function printerAnswers(port: SerialPortLike): Promise<boolean> {
  await write(port, Uint8Array.of(0x10, 0x04, 0x01));
  if (!port.readable) return false;
  const reader = port.readable.getReader();
  const timer = setTimeout(() => void reader.cancel().catch(() => undefined), STATUS_TIMEOUT_MS);
  try {
    const { value } = await reader.read();
    return (value?.length ?? 0) > 0;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}

async function openSession(): Promise<NonNullable<typeof session>> {
  if (session) {
    clearTimeout(session.closeTimer);
    return session;
  }
  const port = (await serial()?.getPorts())?.[0];
  if (!port) throw new Error("Chưa chọn máy in Bluetooth trên máy này");
  try {
    // Cổng Bluetooth bỏ qua tốc độ baud, nhưng Web Serial bắt buộc có.
    await withTimeout(port.open({ baudRate: 9600 }), OPEN_TIMEOUT_MS, NOT_REACHABLE);
  } catch (error) {
    throw portError(error);
  }
  session = { port, confirmed: false };
  try {
    session.confirmed = await printerAnswers(port);
  } catch (error) {
    await closeSession();
    throw portError(error);
  }
  return session;
}

/**
 * Gửi lệnh in ra máy in đã cài. Resolve khi đã gửi hết dữ liệu:
 * `confirmed` = máy in đã trả lời nên chắc chắn đã nối; false = máy in không
 * trả lời lệnh hỏi trạng thái (máy không hỗ trợ, hoặc chưa nối được) — phiếu
 * vẫn được gửi, nhưng có thể không ra.
 */
export function sendToThermalPrinter(bytes: Uint8Array): Promise<{ confirmed: boolean }> {
  const job = queue.then(async () => {
    const current = await openSession();
    try {
      await write(current.port, bytes);
    } catch (error) {
      await closeSession();
      throw portError(error);
    }
    // Đóng cũng xếp hàng: không đóng giữa lúc lệnh in khác đang dùng cổng.
    current.closeTimer = setTimeout(
      () => (queue = queue.then(closeSession)),
      Math.max(KEEP_OPEN_MS, bytes.length / 8 + 10_000)
    );
    return { confirmed: current.confirmed };
  });
  queue = job.catch(() => undefined);
  return job;
}
