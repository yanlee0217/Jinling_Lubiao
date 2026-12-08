import type { Facility } from "@lubiao/schema";

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

type Category = Facility["category"];

const RULES: Array<[(t: Record<string, string>) => boolean, Category]> = [
  [(t) => t.amenity === "toilets", "toilet"],
  [(t) => t.amenity === "drinking_water", "drinking_water"],
  [(t) => t.shop === "convenience", "convenience"],
  [(t) => t.amenity === "pharmacy" || t.healthcare === "pharmacy", "pharmacy"],
  [(t) => t.amenity === "atm", "atm"],
  [(t) => t.railway === "subway_entrance", "metro_entrance"],
  [(t) => t.highway === "bus_stop", "bus_stop"],
  [(t) => t.amenity === "bicycle_rental", "bike_rental"],
  [(t) => t.amenity === "parking", "parking"],
];

/** D-051: compact facilities index built from raw OSM (tiles drop parking, so not from tiles). */
export function buildFacilities(elements: OsmElement[]): Facility[] {
  const out: Facility[] = [];
  for (const e of elements) {
    const tags = e.tags;
    if (!tags) continue;
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    const rule = RULES.find(([match]) => match(tags));
    if (!rule) continue;
    const zh = tags["name:zh"] ?? tags.name;
    const en = tags["name:en"];
    out.push({
      id: `${e.type}/${e.id}`,
      category: rule[1],
      name: { ...(zh ? { zh } : {}), ...(en ? { en } : {}) },
      lng,
      lat,
    });
  }
  return out;
}
