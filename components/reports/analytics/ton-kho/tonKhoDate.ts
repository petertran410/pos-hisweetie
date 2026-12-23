// Ngày của Tồn Kho Theo Ngày: chuỗi YYYY-MM-DD theo giờ VN, tính bằng UTC để không lệch múi giờ.

const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const todayVn = () => iso(Date.now() + VN_OFFSET_MS);

export const shiftDay = (date: string, days: number) =>
  iso(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS);

export const endOfLastMonth = (date: string) =>
  shiftDay(`${date.slice(0, 7)}-01`, -1);
