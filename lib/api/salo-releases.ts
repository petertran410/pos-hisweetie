import { apiClient } from "@/lib/config/api";
import {
  SALO2_INSTALLERS,
  SALO2_UPDATE_PLATFORMS,
  type CommitSalo2ReleaseInput,
  type PublishSalo2ReleaseResult,
  type Salo2Manifest,
  type Salo2ManifestFile,
  type Salo2Release,
} from "@/lib/types/salo-releases";
import {
  compareSemver,
  formatFileSize,
  isSemver,
  salo2FileLabel,
} from "@/components/settings/saloFormat";

/** Tải về bộ cài ~25–100 MB: chờ lâu hơn 30 s mặc định. */
const DOWNLOAD_TIMEOUT_MS = 10 * 60 * 1000;
/**
 * Tải lên từng đoạn 1 MB. Đo 10/12/2026 từ văn phòng: đường qua Cloudflare Singapore lúc tốt gửi 4 MB trong ~2 s, lúc
 * xấu chỉ còn 15–40 KB/s rồi bị cắt sau ~100–170 s — đoạn 4 MB khi đó không bao giờ kịp xong, cứ gửi lại mãi. Đoạn
 * 1 MB vẫn xong trong ~25–70 s ở tốc độ đó, lỗi thì chỉ gửi lại đoạn đó. Backend nhận tối đa 8 MB một đoạn.
 */
export const SALO_CHUNK_BYTES = 1024 * 1024;
/** Ngắn hơn lúc Cloudflare tự cắt (~100–170 s) để thử lại sớm; 1 MB ở 15 KB/s mất ~70 s. */
const CHUNK_TIMEOUT_MS = 2 * 60 * 1000;
/** Mỗi lần thử chỉ tốn tối đa 2 phút nên cho thử nhiều lần: đường chập chờn thường thông lại sau vài lần. */
const CHUNK_ATTEMPTS = 6;
/** Hoàn tất: server tính sha256 từng file (tới vài trăm MB) rồi dời file, giữ mức chờ dư như trước. */
const COMMIT_TIMEOUT_MS = 5 * 60 * 1000;

/** Tên file trong salo2-release.json (như backend kiểm). */
const FILE_NAME =
  /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(tar\.gz|zip|dmg|exe|AppImage)$/;
/** Backend nhận tối đa 12 file một bản, mỗi file ≤ 300 MB. */
const MAX_FILES = 12;
const MAX_FILE_BYTES = 300 * 1024 * 1024;
export const SALO2_MANIFEST_NAME = "salo2-release.json";

export interface SaloUploadProgress {
  /** Byte đã gửi xong (mọi file). */
  sent: number;
  total: number;
  /** File đang gửi, hoặc null khi đang hoàn tất trên server. */
  file: string | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Lỗi mạng / quá giờ / server tạm lỗi: gửi lại được. Lỗi do dữ liệu (400, 403, 409…) thì không. */
function isRetryable(error: unknown): boolean {
  const status = (error as { status?: number }).status ?? 0;
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

const isJson = (f: File) => f.name.toLowerCase().endsWith(".json");

/** Tách salo2-release.json khỏi các file đóng gói đã chọn. */
export function pickSalo2Files(files: File[]): {
  manifest?: File;
  packages: File[];
  /** Lỗi cách chọn (thiếu / thừa file .json), null nếu ổn. */
  problem: string | null;
} {
  const jsons = files.filter(isJson);
  const packages = files.filter((f) => !isJson(f));
  let problem: string | null = null;
  if (jsons.length === 0) {
    problem = `Chưa chọn ${SALO2_MANIFEST_NAME} (nằm cùng thư mục dist/ với các file đóng gói)`;
  } else if (jsons.length > 1) {
    problem = `Chỉ chọn một file ${SALO2_MANIFEST_NAME}`;
  } else if (packages.length === 0) {
    problem = "Chưa chọn file đóng gói nào (.tar.gz, .zip, .dmg, .exe)";
  }
  return { manifest: jsons[0], packages, problem };
}

const list = (names: string[]) => names.join(", ");

/** Đọc + kiểm từng file trong salo2-release.json; lỗi ném Error tiếng Việt. */
function parseManifest(text: string): Salo2Manifest {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`${SALO2_MANIFEST_NAME} không đọc được (không phải JSON)`);
  }
  const data = raw as Partial<Record<keyof Salo2Manifest, unknown>> | null;
  if (!data || typeof data !== "object") {
    throw new Error(`${SALO2_MANIFEST_NAME} không đúng định dạng`);
  }
  const { version, files } = data;
  if (typeof version !== "string" || !isSemver(version)) {
    throw new Error(
      `${SALO2_MANIFEST_NAME}: phiên bản "${String(version ?? "")}" không đúng dạng semver (vd 1.0.2)`,
    );
  }
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error(`${SALO2_MANIFEST_NAME} không có danh sách file`);
  }
  if (files.length > MAX_FILES) {
    throw new Error(
      `${SALO2_MANIFEST_NAME} có ${files.length} file, tối đa ${MAX_FILES}`,
    );
  }

  const seenNames = new Set<string>();
  const seenRoles = new Set<string>();
  const parsed = files.map((item, i): Salo2ManifestFile => {
    const f = (item ?? {}) as Partial<Record<keyof Salo2ManifestFile, unknown>>;
    const where = `${SALO2_MANIFEST_NAME}, file thứ ${i + 1}`;
    if (typeof f.name !== "string" || !FILE_NAME.test(f.name)) {
      throw new Error(`${where}: tên file "${String(f.name ?? "")}" không hợp lệ`);
    }
    const name = f.name;
    if (seenNames.has(name)) {
      throw new Error(`${SALO2_MANIFEST_NAME}: file ${name} bị lặp`);
    }
    seenNames.add(name);
    if (typeof f.size !== "number" || !Number.isInteger(f.size) || f.size < 0) {
      throw new Error(`${SALO2_MANIFEST_NAME}: ${name} thiếu dung lượng (size)`);
    }
    if (f.size > MAX_FILE_BYTES) {
      throw new Error(
        `${name} nặng ${formatFileSize(f.size)}, máy chủ chỉ nhận tối đa ${formatFileSize(MAX_FILE_BYTES)} một file`,
      );
    }
    const platform = f.platform ?? null;
    const installer = f.installer ?? null;
    if ((platform === null) === (installer === null)) {
      throw new Error(
        `${SALO2_MANIFEST_NAME}: ${name} phải có đúng một trong platform hoặc installer`,
      );
    }
    if (
      platform !== null &&
      !(SALO2_UPDATE_PLATFORMS as readonly unknown[]).includes(platform)
    ) {
      throw new Error(
        `${SALO2_MANIFEST_NAME}: ${name} có platform "${String(platform)}" không hợp lệ`,
      );
    }
    if (
      installer !== null &&
      !(SALO2_INSTALLERS as readonly unknown[]).includes(installer)
    ) {
      throw new Error(
        `${SALO2_MANIFEST_NAME}: ${name} có installer "${String(installer)}" không hợp lệ`,
      );
    }
    const role = platform !== null ? `p:${platform}` : `i:${installer}`;
    if (seenRoles.has(role)) {
      throw new Error(
        `${SALO2_MANIFEST_NAME}: có hai file cùng là "${String(platform ?? installer)}"`,
      );
    }
    seenRoles.add(role);
    const sha256 = f.sha256 ?? null;
    if (sha256 !== null && (typeof sha256 !== "string" || !/^[0-9a-f]{64}$/i.test(sha256))) {
      throw new Error(`${SALO2_MANIFEST_NAME}: ${name} có sha256 không hợp lệ`);
    }
    const sig = f.sig ?? null;
    if (sig !== null && typeof sig !== "string") {
      throw new Error(`${SALO2_MANIFEST_NAME}: ${name} có chữ ký (sig) không hợp lệ`);
    }
    return {
      name,
      size: f.size,
      platform: platform as string | null,
      installer: installer as string | null,
      sha256: sha256 === null ? null : sha256.toLowerCase(),
      sig: sig || null,
    };
  });
  return { version, files: parsed };
}

/**
 * Đọc salo2-release.json và đối chiếu với các file đóng gói đã chọn trước khi gửi gì lên, để lỗi (thiếu / thừa file,
 * sai dung lượng, phiên bản không mới hơn bản mới nhất) hiện ngay thay vì sau khi tải xong cả trăm MB.
 */
export async function readSalo2Release(
  manifestFile: File,
  packages: File[],
  latest?: { version: string },
): Promise<Salo2Manifest> {
  const manifest = parseManifest(await manifestFile.text());

  const listed = new Map(manifest.files.map((f) => [f.name, f]));
  const chosen = new Map(packages.map((f) => [f.name, f]));
  const extra = packages.filter((f) => !listed.has(f.name)).map((f) => f.name);
  if (extra.length) {
    throw new Error(
      `${extra.length > 1 ? "Các file" : "File"} ${list(extra)} không có trong ${SALO2_MANIFEST_NAME} — bỏ ra, hoặc chọn đúng ${SALO2_MANIFEST_NAME} của bản này`,
    );
  }
  const missing = manifest.files
    .filter((f) => !chosen.has(f.name))
    .map((f) => `${f.name} (${salo2FileLabel(f)})`);
  if (missing.length) {
    throw new Error(
      `Còn thiếu ${missing.length} file có trong ${SALO2_MANIFEST_NAME}: ${list(missing)}`,
    );
  }
  const wrongSize = manifest.files.filter(
    (f) => chosen.get(f.name)!.size !== f.size,
  );
  if (wrongSize.length) {
    throw new Error(
      `Dung lượng không khớp ${SALO2_MANIFEST_NAME}: ${list(
        wrongSize.map((f) => {
          const got = chosen.get(f.name)!.size;
          // Lệch ít byte thì MB làm tròn trông như nhau: khi đó ghi số byte.
          const fmt =
            formatFileSize(got) === formatFileSize(f.size)
              ? (n: number) => `${n} byte`
              : formatFileSize;
          return `${f.name} (đã chọn ${fmt(got)}, cần ${fmt(f.size)})`;
        }),
      )} — chọn lại đúng các file trong cùng một thư mục dist/`,
    );
  }
  if (latest && !(compareSemver(manifest.version, latest.version) > 0)) {
    throw new Error(
      `Bản ${manifest.version} phải mới hơn bản mới nhất ở đây (${latest.version}). Tăng phiên bản rồi đóng gói lại.`,
    );
  }
  return manifest;
}

export const salo2ReleasesApi = {
  list: () => apiClient.get<Salo2Release[]>("/salo2-releases"),

  download: (version: string, file: string) =>
    apiClient.getBlob(
      `/salo2-releases/files/${encodeURIComponent(version)}/${encodeURIComponent(file)}`,
      DOWNLOAD_TIMEOUT_MS,
    ),

  uploadChunk: (version: string, file: string, offset: number, chunk: Blob) => {
    const fd = new FormData();
    fd.append("version", version);
    fd.append("file", file);
    fd.append("offset", String(offset));
    fd.append("chunk", chunk, file);
    return apiClient.postForm<{ received: number }>(
      "/salo2-releases/chunks",
      fd,
      CHUNK_TIMEOUT_MS,
    );
  },

  commit: (input: CommitSalo2ReleaseInput) =>
    apiClient.post<PublishSalo2ReleaseResult>(
      "/salo2-releases/commit",
      input,
      COMMIT_TIMEOUT_MS,
    ),

  /** Gỡ một bản (xoá file trên server). Server có thể trả thân rỗng: coi như xong. */
  remove: (version: string) =>
    apiClient
      .delete(`/salo2-releases/${encodeURIComponent(version)}`)
      .catch((error: unknown) => {
        if (error instanceof SyntaxError) return null;
        throw error;
      }),

  /**
   * Gửi một file theo từng đoạn, đoạn sau đi tiếp từ số byte server báo đã nhận (`received`). Lỗi mạng thì gửi lại
   * đoạn đó: nếu lần trước server đã ghi rồi (chỉ mất phản hồi) thì server bỏ qua phần đã có, không phải gửi lại cả
   * file. Chỉ khi lệch hẳn (409) mới gửi lại file từ đầu.
   */
  uploadFile: async (
    version: string,
    file: File,
    onSent: (bytes: number) => void,
  ) => {
    let offset = 0;
    let restarts = 0;
    // File rỗng vẫn gửi một đoạn rỗng để server tạo file trong .incoming.
    do {
      const chunk = file.slice(offset, offset + SALO_CHUNK_BYTES);
      try {
        let received = 0;
        for (let attempt = 1; ; attempt++) {
          try {
            ({ received } = await salo2ReleasesApi.uploadChunk(
              version,
              file.name,
              offset,
              chunk,
            ));
            break;
          } catch (error) {
            if (attempt >= CHUNK_ATTEMPTS || !isRetryable(error)) throw error;
            await sleep(1000 * attempt);
          }
        }
        // Server là nguồn đúng; số lạ (không tiến lên, vượt quá file) thì đi theo đoạn vừa gửi như trước.
        const next =
          received > offset && received <= file.size
            ? received
            : offset + chunk.size;
        onSent(next - offset);
        offset = next;
      } catch (error) {
        const status = (error as { status?: number }).status;
        if (status !== 409 || restarts >= 2) throw error;
        restarts += 1;
        onSent(-offset);
        offset = 0;
      }
    } while (offset < file.size);
  },
};
