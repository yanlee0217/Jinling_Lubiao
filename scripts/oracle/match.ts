import type { TileFeature } from "../lib/pmtiles-node.ts";

export type FeatureKind = "street" | "junction" | "admin" | "metro_line" | "metro_station" | "hsr_station" | "facility";
export interface Expected {
  id: string;
  kind: FeatureKind;
  name_zh: string;
  lngLat: [number, number];
}

type G = { type: string; coordinates: unknown };
const R = 6371008.8;

/** Equirectangular metres from `origin`; good to well under 1% at city scale. */
function toXY([lng, lat]: [number, number], [olng, olat]: [number, number]): [number, number] {
  const k = Math.cos((olat * Math.PI) / 180);
  return [((lng - olng) * Math.PI * R * k) / 180, ((lat - olat) * Math.PI * R) / 180];
}

function segDist(p: [number, number], a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function pointsOf(g: G): [number, number][][] {
  const c = g.coordinates as never;
  switch (g.type) {
    case "Point": return [[c as [number, number]]];
    case "MultiPoint": return (c as [number, number][]).map((p) => [p]);
    case "LineString": return [c as [number, number][]];
    case "MultiLineString": return c as [number, number][][];
    case "Polygon": return c as [number, number][][];
    case "MultiPolygon": return (c as [number, number][][][]).flat();
    default: return [];
  }
}

/** Metres from `at` to the nearest vertex or segment of `g` (polygon edges, not interior). */
export function distanceToGeometryM(g: G, at: [number, number]): number {
  let best = Infinity;
  for (const part of pointsOf(g)) {
    const xy = part.map((p) => toXY(p, at));
    if (xy.length === 1) best = Math.min(best, Math.hypot(xy[0]![0], xy[0]![1]));
    for (let i = 0; i + 1 < xy.length; i++) best = Math.min(best, segDist([0, 0], xy[i]!, xy[i + 1]!));
  }
  return best;
}

const nameOf = (f: TileFeature): string[] =>
  [f.props.name, f.props["name:zh-Hans"], f.props["name:zh"]].filter((n): n is string => typeof n === "string");

const isStation = (k: FeatureKind) => k === "metro_station" || k === "hsr_station";
// Wikidata labels stations with a trailing 站, OSM often does not (and Hangzhou's 火车东站 becomes 火车东站站).
const sameName = (n: string, want: string, station: boolean) =>
  n === want || (station && (n + "站" === want || n === want + "站"));

export function findMatch(features: TileFeature[], e: Expected, toleranceM: number): TileFeature | undefined {
  const st = isStation(e.kind);
  return features.find((f) => nameOf(f).some((n) => sameName(n, e.name_zh, st)) && distanceToGeometryM(f.geometry, e.lngLat) <= toleranceM);
}
