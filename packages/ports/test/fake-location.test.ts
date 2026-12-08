import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fromWgs84 } from "@lubiao/geo";
import { FakeClock, FakeLocationPort, type RawFix } from "../src/index";

const gpx = readFileSync(join(__dirname, "../../../fixtures/tracks/street-walk.gpx"), "utf8");
const t0 = Date.parse("2026-12-10T08:00:00Z");

function run(opts: ConstructorParameters<typeof FakeLocationPort>[2] = {}) {
  const clock = new FakeClock(t0 - 1000);
  const port = new FakeLocationPort(gpx, clock, opts);
  const fixes: RawFix[] = [];
  const off = port.subscribe((f) => fixes.push(f));
  return { clock, fixes, off };
}

describe("FakeLocationPort", () => {
  it("REQ-LOC-01 emits each fix when the fake clock reaches its timestamp", () => {
    const { clock, fixes } = run();
    expect(fixes).toHaveLength(0);
    clock.advance(1000);
    expect(fixes.map((f) => f.ts)).toEqual([t0]);
    clock.advance(60_000);
    clock.advance(60_000);
    expect(fixes.map((f) => f.ts)).toEqual([t0, t0 + 60_000, t0 + 120_000]);
    expect(fixes[0]).toMatchObject({ lng: 118.7845, lat: 32.0414, assumed_crs: "wgs84" });
  });

  it("REQ-LOC-01 emits nothing after unsubscribe", () => {
    const { clock, fixes, off } = run();
    off();
    clock.advance(200_000);
    expect(fixes).toHaveLength(0);
  });

  it("REQ-LOC-02 gcjShift reports GCJ-02 coordinates while still claiming wgs84", () => {
    const { clock, fixes } = run({ gcjShift: true });
    clock.advance(1000);
    const [lng, lat] = fromWgs84([118.7845, 32.0414], "gcj02");
    expect(fixes[0]).toMatchObject({ lng, lat, assumed_crs: "wgs84" });
  });

  it("REQ-LOC-01 teleport moves the whole track so it starts at the given point", () => {
    const { clock, fixes } = run({ teleport: [120.1488, 30.2591] });
    clock.advance(1000 + 60_000);
    expect(fixes[0]).toMatchObject({ lng: 120.1488, lat: 30.2591 });
    expect(fixes[1]!.lng).toBeCloseTo(120.1488 + 0.001, 6);
  });
});
