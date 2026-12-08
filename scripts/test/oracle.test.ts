import { describe, expect, it } from "vitest";
import { distanceToGeometryM, findMatch, type Expected } from "../oracle/match.ts";
import type { TileFeature } from "../lib/pmtiles-node.ts";

const road = (name: string, coords: [number, number][]): TileFeature => ({
  layer: "roads",
  props: { name, kind: "major_road" },
  geometry: { type: "LineString", coordinates: coords },
});
const exp: Expected = { id: "s1", kind: "street", name_zh: "中山东路", lngLat: [118.8, 32.04] };

describe("distanceToGeometryM", () => {
  it("REQ-MAP-01 is ~0 for a point on a line and measures metres off it", () => {
    const line = { type: "LineString", coordinates: [[118.79, 32.04], [118.81, 32.04]] };
    expect(distanceToGeometryM(line, [118.8, 32.04])).toBeLessThan(1);
    // 0.001 degrees of latitude is about 111 m
    expect(distanceToGeometryM(line, [118.8, 32.041])).toBeGreaterThan(105);
    expect(distanceToGeometryM(line, [118.8, 32.041])).toBeLessThan(117);
  });
  it("REQ-MAP-01 handles a Point geometry", () => {
    expect(distanceToGeometryM({ type: "Point", coordinates: [118.8, 32.04] }, [118.8, 32.04])).toBe(0);
  });
});

describe("findMatch", () => {
  it("REQ-MAP-01 matches the right name within tolerance", () => {
    const f = road("中山东路", [[118.79, 32.04], [118.81, 32.04]]);
    expect(findMatch([f], exp, 150)?.props.name).toBe("中山东路");
  });
  it("REQ-MAP-01 does not match a different name at the same place", () => {
    expect(findMatch([road("长白街", [[118.79, 32.04], [118.81, 32.04]])], exp, 150)).toBeUndefined();
  });
  it("REQ-MAP-01 does not match the right name more than the tolerance away", () => {
    expect(findMatch([road("中山东路", [[118.79, 32.06], [118.81, 32.06]])], exp, 150)).toBeUndefined();
  });
  it("REQ-MAP-01 accepts the name:zh-Hans property as the Chinese name", () => {
    const f: TileFeature = { layer: "roads", props: { name: "Zhongshan E Rd", "name:zh-Hans": "中山东路" }, geometry: { type: "LineString", coordinates: [[118.79, 32.04], [118.81, 32.04]] } };
    expect(findMatch([f], exp, 150)).toBeDefined();
  });
  it("REQ-MAP-01 treats a trailing 站 as optional for stations, including the 火车东站站 trap", () => {
    const station = (name: string): TileFeature => ({ layer: "pois", props: { name, kind: "station" }, geometry: { type: "Point", coordinates: [118.78, 32.04] } });
    const e: Expected = { id: "m1", kind: "metro_station", name_zh: "新街口站", lngLat: [118.78, 32.04] };
    expect(findMatch([station("新街口")], e, 150)).toBeDefined();
    const trap: Expected = { id: "m2", kind: "metro_station", name_zh: "火车东站站", lngLat: [118.78, 32.04] };
    expect(findMatch([station("火车东站")], trap, 150)).toBeDefined();
    expect(findMatch([station("火车南站")], trap, 150)).toBeUndefined();
  });
});
