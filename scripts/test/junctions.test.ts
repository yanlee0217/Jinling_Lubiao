import { describe, expect, it } from "vitest";
import { computeJunctions, type NamedRoad } from "../lib/junctions.ts";

const road = (name: string, ...coords: [number, number][]): NamedRoad => ({ name, lines: [coords] });

describe("computeJunctions", () => {
  it("REQ-MAP-02 names a crossing 'A与B' with the names in a stable order and puts it at the crossing", () => {
    const j = computeJunctions([
      road("中山东路", [118.79, 32.04], [118.81, 32.04]),
      road("珠江路", [118.8, 32.03], [118.8, 32.05]),
    ]);
    expect(j).toHaveLength(1);
    expect(j[0]!.name).toBe("中山东路与珠江路");
    expect(j[0]!.lngLat[0]).toBeCloseTo(118.8, 5);
    expect(j[0]!.lngLat[1]).toBeCloseTo(32.04, 5);
  });
  it("REQ-MAP-02 counts a T-junction where one road ends on another", () => {
    const j = computeJunctions([
      road("中山东路", [118.79, 32.04], [118.81, 32.04]),
      road("长白街", [118.8, 32.04], [118.8, 32.05]),
    ]);
    expect(j.map((x) => x.name)).toEqual(["中山东路与长白街"]);
  });
  it("REQ-MAP-02 ignores roads that do not meet and roads with the same name", () => {
    expect(computeJunctions([road("中山东路", [118.79, 32.04], [118.81, 32.04]), road("珠江路", [118.8, 32.05], [118.8, 32.06])])).toEqual([]);
    expect(computeJunctions([road("中山东路", [118.79, 32.04], [118.81, 32.04]), road("中山东路", [118.8, 32.03], [118.8, 32.05])])).toEqual([]);
  });
  it("REQ-MAP-02 reports one junction when a road is split into several tile pieces", () => {
    const j = computeJunctions([
      road("中山东路", [118.79, 32.04], [118.8, 32.04]),
      road("中山东路", [118.8, 32.04], [118.81, 32.04]),
      road("珠江路", [118.8, 32.03], [118.8, 32.05]),
    ]);
    expect(j).toHaveLength(1);
  });
});
