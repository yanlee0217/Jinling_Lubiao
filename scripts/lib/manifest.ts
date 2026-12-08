import { createHash } from "node:crypto";

export const MAX_CHUNK_BYTES = 20 * 1024 * 1024; // D-021

export interface ChunkRef {
  index: number;
  bytes: number;
  sha256: string;
}

export function splitIntoChunks(data: Buffer, limit: number = MAX_CHUNK_BYTES): { chunks: Buffer[]; refs: ChunkRef[] } {
  const chunks: Buffer[] = [];
  for (let off = 0; off < data.length; off += limit) chunks.push(data.subarray(off, Math.min(off + limit, data.length)));
  const refs = chunks.map((c, index) => ({ index, bytes: c.length, sha256: createHash("sha256").update(c).digest("hex") }));
  return { chunks, refs };
}
