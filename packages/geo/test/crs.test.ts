import { readFileSync } from "node:fs";
import { join } from "node:path";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fromWgs84, toWgs84 } from "../src/crs";

type LngLat = [number, number];
const fx = JSON.parse(readFileSync(join(__dirname, "../../../fixtures/crs-vectors.json"), "utf8")) as {
  vectors: { name: string; wgs84: LngLat; gcj02: LngLat; bd09: LngLat }[];
  negative_controls: { name: string; wgs84: LngLat }[];
  singapore_documented_shift: { wgs84: LngLat; gcj02: LngLat };
};
const metres = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110540);

describe("toWgs84", () => {
  it("REQ-CRS-01 gcj02 -> wgs84 is within 2 m of the reference for every vector", () => {
    for (const v of fx.vectors) expect(metres(toWgs84(v.gcj02, "gcj02"), v.wgs84), v.name).toBeLessThan(2);
  });
  it("REQ-CRS-01 bd09 -> wgs84 is within 2 m of the reference for every vector", () => {
    for (const v of fx.vectors) expect(metres(toWgs84(v.bd09, "bd09"), v.wgs84), v.name).toBeLessThan(2);
  });
  it("REQ-CRS-01 wgs84 input is returned unchanged", () => {
    expect(toWgs84([118.8, 32.0], "wgs84")).toEqual([118.8, 32.0]);
  });
});

describe("fromWgs84", () => {
  it("REQ-CRS-01 wgs84 -> gcj02 and bd09 match the reference within 1 m", () => {
    for (const v of fx.vectors) {
      expect(metres(fromWgs84(v.wgs84, "gcj02"), v.gcj02), v.name).toBeLessThan(1);
      expect(metres(fromWgs84(v.wgs84, "bd09"), v.bd09), v.name).toBeLessThan(1);
    }
  });
});

describe("China bounding box", () => {
  it("REQ-CRS-02 points outside the box are returned unchanged", () => {
    for (const n of fx.negative_controls) expect(fromWgs84(n.wgs84, "gcj02"), n.name).toEqual(n.wgs84);
  });
  it("REQ-CRS-02 the documented Singapore point shifts, as the standard box includes it", () => {
    const s = fx.singapore_documented_shift;
    expect(metres(fromWgs84(s.wgs84, "gcj02"), s.gcj02)).toBeLessThan(1);
    expect(metres(fromWgs84(s.wgs84, "gcj02"), s.wgs84)).toBeGreaterThan(10);
  });
});

describe("round trip", () => {
  it("REQ-CRS-03 wgs84 -> gcj02 -> wgs84 is within 2 m across Nanjing and Hangzhou", () => {
    fc.assert(
      fc.property(fc.double({ min: 118.5, max: 120.6, noNaN: true }), fc.double({ min: 29.9, max: 32.3, noNaN: true }), (lng, lat) => {
        const p: LngLat = [lng, lat];
        return metres(toWgs84(fromWgs84(p, "gcj02"), "gcj02"), p) < 2;
      }),
      { numRuns: 500 },
    );
  });
});
