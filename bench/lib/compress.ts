import { brotliCompressSync, constants, gzipSync, zstdCompressSync } from "node:zlib";

export const brotli = (data: string | Uint8Array): Uint8Array =>
  brotliCompressSync(data, {
    params: { [constants.BROTLI_PARAM_SIZE_HINT]: Buffer.byteLength(data) },
  });

export interface Sizes {
  min: number;
  gzip: number;
  brotli: number;
  zstd: number;
}

export const FORMATS = ["min", "gzip", "brotli", "zstd"] as const;

/** The same bytes compress to the same size, and most builds repeat what another one made. */
const known = new Map<string, Sizes>();

/** Bytes as files kept on a server ready to send: the strongest level of each. */
export function sizes(data: string): Sizes {
  const key = new Bun.CryptoHasher("sha256").update(data).digest("base64");
  const before = known.get(key);
  if (before) return before;
  const level = { params: { [constants.ZSTD_c_compressionLevel]: 19 } };
  const result = {
    min: Buffer.byteLength(data),
    gzip: gzipSync(data, { level: 9 }).length,
    brotli: brotli(data).length,
    zstd: zstdCompressSync(data, level).length,
  };
  known.set(key, result);
  return result;
}

export const add = (list: readonly Sizes[]): Sizes => {
  const total = { min: 0, gzip: 0, brotli: 0, zstd: 0 };
  for (const one of list) for (const format of FORMATS) total[format] += one[format];
  return total;
};
