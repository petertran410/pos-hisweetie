/**
 * Khoá nền tảng của gói cập nhật trong app (đúng như `current_platform_key()` của bộ cập nhật Salo2).
 */
export const SALO2_UPDATE_PLATFORMS = [
  "macos-aarch64-tar",
  "macos-x86_64-tar",
  "windows-x86_64-zip",
  "windows-aarch64-zip",
  "linux-x86_64-appimage",
  "linux-aarch64-appimage",
] as const;
export type Salo2UpdatePlatform = (typeof SALO2_UPDATE_PLATFORMS)[number];

/** Bộ cài lần đầu, tải trên trang này. Thứ tự cũng là thứ tự nút tải. */
export const SALO2_INSTALLERS = [
  "macos-arm64-dmg",
  "macos-x64-dmg",
  "windows-x64-setup",
] as const;
export type Salo2Installer = (typeof SALO2_INSTALLERS)[number];

/** Một file của bản phát hành: đúng một trong `platform` (gói cập nhật) hoặc `installer` (bộ cài). */
export interface Salo2ReleaseFile {
  /** vd "Salo2-macos-arm64.app.tar.gz" */
  name: string;
  /** Server tự đo. */
  size: number;
  /** Server tự tính (hex thường). */
  sha256: string;
  platform: string | null;
  installer: string | null;
  /** Chữ ký Ed25519 (base64) của chuỗi sha256; GET / không trả. */
  sig?: string | null;
}

/** Một bản phát hành Salo2, như GET /salo2-releases trả về (mới nhất trước). */
export interface Salo2Release {
  /** semver "1.0.2" (cho phép -pre) */
  version: string;
  /** Markdown, tối đa 5000 ký tự. */
  notes: string;
  publishedAt: string;
  /** CI đăng → { id: 0, name: "GitHub Actions" } */
  uploadedBy: { id: number; name: string } | null;
  files: Salo2ReleaseFile[];
}

/** Một file trong `salo2-release.json` (scripts/salo2-release-manifest.py của Salo2 tạo cạnh các file trong dist/). */
export interface Salo2ManifestFile {
  name: string;
  platform: string | null;
  installer: string | null;
  size: number;
  sha256: string | null;
  sig: string | null;
}

export interface Salo2Manifest {
  version: string;
  files: Salo2ManifestFile[];
}

/** Body của POST /salo2-releases/commit. */
export interface CommitSalo2ReleaseInput {
  version: string;
  notes: string;
  files: Array<
    Pick<Salo2ManifestFile, "name" | "platform" | "installer" | "sha256" | "sig">
  >;
}

export interface PublishSalo2ReleaseResult {
  version: string;
  publishedAt: string;
}
