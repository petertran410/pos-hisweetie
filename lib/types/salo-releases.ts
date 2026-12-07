/** Một bản phát hành app Salo (Mac), như /salo-releases trả về (mới nhất trước). */
export interface SaloRelease {
  version: string;
  build: number;
  minimumSystemVersion: string;
  hardwareRequirements?: string;
  publishedAt: string;
  notes: string;
  uploadedBy: { id: number; name: string } | null;
  /** File cho cập nhật trong app (Sparkle). */
  archive: { file: string; length: number };
  /** File để cài lần đầu. */
  dmg: { file: string; length: number };
}

export interface PublishSaloReleaseResult {
  version: string;
  build: number;
  publishedAt: string;
}
