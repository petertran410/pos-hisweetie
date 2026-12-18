/**
 * Đọc lại tin đặt xe đã gửi (mẫu của DeliveryBookingModal) để điền sẵn khi sửa tin:
 * 🚚 ĐẶT XE GIAO HÀNG + mã │ NGƯỜI GỬI │ NGƯỜI NHẬN[ n] │ Thanh toán / Phương tiện / Ghi chú / Khối lượng.
 * Phần nào không đọc được thì để trống (màn soạn dùng giá trị mặc định từ chứng từ).
 */

export interface ParsedReceiver {
  name: string;
  phone: string;
  address: string;
  note: string;
  /** Khối lượng dạng "26,8" (không kèm "kg"). */
  weight: string;
}

export interface ParsedBooking {
  sender: { name: string; phone: string; address: string } | null;
  receivers: ParsedReceiver[];
  /** Nhãn bên thanh toán như trong tin ("Người gửi" / "Người nhận"). */
  payer: string | null;
  /** Nhãn phương tiện; không có dòng "Phương tiện" = Thông thường. */
  vehicle: string;
}

// SĐT: chỉ chữ số, khoảng trắng, dấu chấm/phẩy, +, ngoặc (vd "0905 334 333, 0961 038 048", "0909907767 (1)")
const PHONE = /^[\d\s.,+()-]{8,}$/;
const NOTE = "Ghi chú:";
const WEIGHT = "Khối lượng:";

const stripPrefix = (line: string, prefix: string) => line.slice(prefix.length).trim();
const weightOf = (line: string) => stripPrefix(line, WEIGHT).replace(/\s*kg$/i, "").trim();

const emptyReceiver = (): ParsedReceiver => ({ name: "", phone: "", address: "", note: "", weight: "" });

export function parseBookingText(text: string): ParsedBooking {
  const out: ParsedBooking = { sender: null, receivers: [], payer: null, vehicle: "Thông thường" };
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length);

  for (const lines of blocks) {
    const [head, ...rest] = lines;
    if (head === "NGƯỜI GỬI") {
      const m = (rest[0] ?? "").match(/^(.*?)\s+-\s+([\d\s.,+()-]{8,})$/);
      out.sender = {
        name: (m ? m[1] : rest[0] ?? "").trim(),
        phone: m ? m[2].trim() : "",
        address: rest.slice(1).join(", "),
      };
    } else if (/^NGƯỜI NHẬN(\s+\d+)?$/.test(head)) {
      const r = emptyReceiver();
      r.name = rest[0] ?? "";
      const address: string[] = [];
      rest.slice(1).forEach((l, i) => {
        if (l.startsWith(NOTE)) r.note = stripPrefix(l, NOTE);
        else if (l.startsWith(WEIGHT)) r.weight = weightOf(l);
        else if (i === 0 && PHONE.test(l)) r.phone = l;
        else address.push(l);
      });
      r.address = address.join(", ");
      out.receivers.push(r);
    } else if (head.startsWith("🚚")) {
      // tiêu đề + mã chứng từ: không cần
    } else {
      // Khối cuối: thanh toán, phương tiện; 1 người nhận thì kèm ghi chú, khối lượng
      for (const l of lines) {
        if (l.startsWith("Thanh toán:")) out.payer = stripPrefix(l, "Thanh toán:");
        else if (l.startsWith("Phương tiện:")) out.vehicle = stripPrefix(l, "Phương tiện:");
        else if (l.startsWith(NOTE) && out.receivers.length === 1) out.receivers[0].note = stripPrefix(l, NOTE);
        else if (l.startsWith(WEIGHT) && out.receivers.length === 1) out.receivers[0].weight = weightOf(l);
      }
    }
  }
  return out;
}

/**
 * Người nhận đã đọc được cho từng chứng từ: khớp theo mã trong ghi chú, không có thì theo thứ tự
 * (chỉ khi số người nhận bằng số chứng từ).
 */
export function receiverForDoc(
  parsed: ParsedBooking,
  code: string,
  index: number,
  docCount: number,
): ParsedReceiver | null {
  const byCode = code ? parsed.receivers.find((r) => r.note.split(/[\s,-]+/).includes(code)) : undefined;
  if (byCode) return byCode;
  return parsed.receivers.length === docCount ? (parsed.receivers[index] ?? null) : null;
}
