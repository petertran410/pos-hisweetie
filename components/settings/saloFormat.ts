import { formatNumber } from "@/lib/utils";
import type { Salo2ReleaseFile } from "@/lib/types/salo-releases";

/** Tên bộ cài trên nút tải / trong bảng. */
export const SALO2_INSTALLER_LABEL: Record<string, string> = {
  "macos-arm64-dmg": "macOS Apple Silicon (.dmg)",
  "macos-x64-dmg": "macOS Intel (.dmg)",
  "windows-x64-setup": "Windows (Setup .exe)",
};

/** Tên gói cập nhật trong app (Salo2 tự tải, không cần tải tay). */
export const SALO2_PLATFORM_LABEL: Record<string, string> = {
  "macos-aarch64-tar": "Cập nhật macOS Apple Silicon",
  "macos-x86_64-tar": "Cập nhật macOS Intel",
  "windows-x86_64-zip": "Cập nhật Windows x64",
  "windows-aarch64-zip": "Cập nhật Windows ARM64",
  "linux-x86_64-appimage": "Linux x64 (AppImage)",
  "linux-aarch64-appimage": "Linux ARM64 (AppImage)",
};

/** "macOS Intel (.dmg)", "Cập nhật Windows x64"…; khoá lạ thì hiện nguyên khoá. */
export function salo2FileLabel(
  f: Pick<Salo2ReleaseFile, "platform" | "installer" | "name">,
): string {
  if (f.installer) return SALO2_INSTALLER_LABEL[f.installer] ?? f.installer;
  if (f.platform) return SALO2_PLATFORM_LABEL[f.platform] ?? f.platform;
  return f.name;
}

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

/** "1.0.2", "1.1.0-beta.1" (không nhận "v1.0.2", "1.0"). */
export function isSemver(version: string): boolean {
  return SEMVER.test(version);
}

/**
 * So hai phiên bản semver: âm nếu a cũ hơn b, 0 nếu bằng, dương nếu a mới hơn. Bản -pre cũ hơn bản chính cùng số
 * ("1.1.0-beta.1" < "1.1.0"); phần -pre so từng đoạn, đoạn số so theo số và cũ hơn đoạn chữ. Chuỗi sai dạng → NaN.
 */
export function compareSemver(a: string, b: string): number {
  const ma = SEMVER.exec(a);
  const mb = SEMVER.exec(b);
  if (!ma || !mb) return NaN;
  for (let i = 1; i <= 3; i++) {
    const d = Number(ma[i]) - Number(mb[i]);
    if (d !== 0) return d;
  }
  const pa = ma[4]?.split(".");
  const pb = mb[4]?.split(".");
  if (!pa || !pb) return (pa ? -1 : 0) + (pb ? 1 : 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (pa[i] === undefined) return -1;
    if (pb[i] === undefined) return 1;
    const na = /^\d+$/.test(pa[i]);
    const nb = /^\d+$/.test(pb[i]);
    if (na && nb) {
      const d = Number(pa[i]) - Number(pb[i]);
      if (d !== 0) return d;
    } else if (na !== nb) {
      return na ? -1 : 1;
    } else if (pa[i] !== pb[i]) {
      return pa[i] < pb[i] ? -1 : 1;
    }
  }
  return 0;
}

/** Thời gian còn lại khi tải lên: "còn khoảng 40 giây", "còn khoảng 12 phút", "còn khoảng 1 giờ 5 phút". */
export function formatRemaining(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  if (seconds < 60)
    return `còn khoảng ${Math.max(5, Math.ceil(seconds / 5) * 5)} giây`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `còn khoảng ${minutes} phút`;
  const rest = minutes % 60;
  return `còn khoảng ${Math.floor(minutes / 60)} giờ${rest ? ` ${rest} phút` : ""}`;
}

/** Dung lượng file app: "26.3 MB" (số theo en-US như phần còn lại của POS). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024)
    return `${formatNumber(bytes / 1024, "en-US", { max: 0 })} KB`;
  return `${formatNumber(bytes / 1024 / 1024, "en-US", { max: 1 })} MB`;
}
