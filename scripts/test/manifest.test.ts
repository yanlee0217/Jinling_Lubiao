import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { splitIntoChunks } from "../lib/manifest.ts";

describe("splitIntoChunks", () => {
  it("REQ-READY-01 splits into chunks of at most the limit and records sha256 of each", () => {
    const data = Buffer.alloc(25, 7);
    const { chunks, refs } = splitIntoChunks(data, 10);
    expect(chunks.map((c) => c.length)).toEqual([10, 10, 5]);
    expect(refs[2]).toEqual({ index: 2, bytes: 5, sha256: createHash("sha256").update(chunks[2]!).digest("hex") });
  });
  it("REQ-READY-01 reassembling the chunks gives back the original bytes", () => {
    const data = Buffer.from(Array.from({ length: 33 }, (_, i) => i));
    const { chunks } = splitIntoChunks(data, 8);
    expect(Buffer.concat(chunks).equals(data)).toBe(true);
  });
});
