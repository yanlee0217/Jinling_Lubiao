import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildFacilities, type OsmElement } from "../lib/facilities.ts";

const node = (id: number, tags: Record<string, string>, lat = 32.04, lon = 118.78): OsmElement => ({ type: "node", id, lat, lon, tags });

describe("buildFacilities", () => {
  it("REQ-MAP-05 maps OSM tags to the D-051 categories", () => {
    const f = buildFacilities([
      node(1, { amenity: "toilets" }),
      node(2, { amenity: "drinking_water" }),
      node(3, { shop: "convenience" }),
      node(4, { amenity: "pharmacy" }),
      node(5, { amenity: "atm" }),
      node(6, { railway: "subway_entrance" }),
      node(7, { highway: "bus_stop" }),
      node(8, { amenity: "bicycle_rental" }),
      node(9, { amenity: "parking" }),
      node(10, { amenity: "cafe" }),
    ]);
    expect(f.map((x) => x.category).sort()).toEqual(
      ["atm", "bike_rental", "bus_stop", "convenience", "drinking_water", "metro_entrance", "parking", "pharmacy", "toilet"],
    );
  });
  it("REQ-MAP-05 takes Chinese then English names, and uses the centre of ways", () => {
    const [f] = buildFacilities([{ type: "way", id: 7, center: { lat: 32.1, lon: 118.9 }, tags: { amenity: "pharmacy", name: "大参林", "name:en": "Dashenlin" } }]);
    expect(f).toMatchObject({ id: "way/7", category: "pharmacy", name: { zh: "大参林", en: "Dashenlin" }, lng: 118.9, lat: 32.1 });
  });
  it("REQ-MAP-05 skips elements with no coordinates", () => {
    expect(buildFacilities([{ type: "relation", id: 9, tags: { amenity: "toilets" } }])).toEqual([]);
  });
  it("REQ-MAP-05 finds real facilities in the Xinjiekou OSM sample", () => {
    const osm = JSON.parse(readFileSync(join(__dirname, "../../fixtures/osm/nj_xinjiekou.json"), "utf8")) as { elements: OsmElement[] };
    const f = buildFacilities(osm.elements);
    expect(f.filter((x) => x.category === "metro_entrance").length).toBeGreaterThanOrEqual(20);
  });
});
