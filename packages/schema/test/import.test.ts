import { describe, expect, it } from "vitest";
import { ImportFileSchema, FacilitySchema } from "../src/index";

const nanjingSouth = { name: { zh: "南京南站", en: "Nanjing South" }, coordinates: [118.798537, 31.968789] };

describe("ImportFileSchema", () => {
  it("REQ-IMPORT-01 rejects an item without crs and tells the sender to add crs", () => {
    const r = ImportFileSchema.safeParse({ items: [nanjingSouth] });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain("add crs");
  });

  it("REQ-IMPORT-01 accepts file-level crs for items that omit it", () => {
    const r = ImportFileSchema.safeParse({ crs: "wgs84", items: [nanjingSouth] });
    expect(r.success).toBe(true);
  });

  it("REQ-IMPORT-01 rejects an unknown crs value", () => {
    const r = ImportFileSchema.safeParse({ items: [{ ...nanjingSouth, crs: "epsg3857" }] });
    expect(r.success).toBe(false);
  });

  it("REQ-IMPORT-03 rejects latitude outside -90..90", () => {
    const r = ImportFileSchema.safeParse({ crs: "wgs84", items: [{ ...nanjingSouth, coordinates: [30, 120] }] });
    expect(r.success).toBe(false);
  });

  it("REQ-IMPORT-03 rejects swapped [lat, lng] order for a Nanjing point", () => {
    const r = ImportFileSchema.safeParse({ crs: "wgs84", items: [{ ...nanjingSouth, coordinates: [31.968789, 118.798537] }] });
    expect(r.success).toBe(false);
  });
});

describe("FacilitySchema", () => {
  it("REQ-MAP-05 accepts a D-051 category and rejects an unknown one", () => {
    const ok = { id: "n1", category: "toilet", name: { zh: "公厕" }, lng: 118.8, lat: 32.0 };
    expect(FacilitySchema.safeParse(ok).success).toBe(true);
    expect(FacilitySchema.safeParse({ ...ok, category: "casino" }).success).toBe(false);
  });
});
