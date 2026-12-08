import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lngLatToTile, openPack, type TileFeature } from "../lib/pmtiles-node.ts";
import { findMatch, type Expected, type FeatureKind } from "./match.ts";

// Usage: node scripts/oracle/map-acceptance.ts <pack.pmtiles> [zoom=15]
// D-022: option passes when >= 95% of fixtures/map-acceptance.json features are found by name within tolerance.
const LAYERS: Partial<Record<FeatureKind, string[]>> = {
  street: ["roads"],
  admin: ["places", "boundaries", "pois"],
  metro_station: ["pois", "transit", "roads"],
  hsr_station: ["pois", "transit"],
};

const ZOOM_BY_KIND: Partial<Record<FeatureKind, number>> = { admin: 11 }; // district labels sit far from Wikidata's centre point

const root = new URL("../..", import.meta.url).pathname;
const fx = JSON.parse(readFileSync(join(root, "fixtures/map-acceptance.json"), "utf8")) as { tolerance_m: Record<string, number>; features: Expected[] };
const packPath = process.argv[2];
const zDefault = Number(process.argv[3] ?? 15);
if (!packPath) throw new Error("usage: map-acceptance.ts <pack.pmtiles> [zoom]");

const pack = openPack(packPath);
const hdr = await pack.header();
const inPack = (e: Expected) => e.lngLat[0] >= hdr.minLon && e.lngLat[0] <= hdr.maxLon && e.lngLat[1] >= hdr.minLat && e.lngLat[1] <= hdr.maxLat;
const features = fx.features.filter(inPack);
const cache = new Map<string, TileFeature[]>();
async function around(e: Expected): Promise<TileFeature[]> {
  const z = ZOOM_BY_KIND[e.kind] ?? zDefault;
  const [cx, cy] = lngLatToTile(e.lngLat[0], e.lngLat[1], z);
  const out: TileFeature[] = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    const k = `${z}/${cx + dx}/${cy + dy}`;
    if (!cache.has(k)) cache.set(k, await pack.tile(z, cx + dx, cy + dy));
    out.push(...cache.get(k)!);
  }
  return out;
}

const byKind = new Map<string, { found: number; total: number; missing: string[] }>();
let found = 0;
for (const e of features) {
  const layers = LAYERS[e.kind];
  const tiles = (await around(e)).filter((f) => !layers || layers.includes(f.layer));
  const ok = findMatch(tiles, e, fx.tolerance_m[e.kind] ?? fx.tolerance_m.default ?? 150) !== undefined;
  const s = byKind.get(e.kind) ?? { found: 0, total: 0, missing: [] };
  s.total++;
  if (ok) { s.found++; found++; } else s.missing.push(e.name_zh);
  byKind.set(e.kind, s);
}
pack.close();
for (const [k, s] of byKind) console.log(`${k.padEnd(14)} ${s.found}/${s.total}${s.missing.length ? "  missing: " + s.missing.join(", ") : ""}`);
const pct = (100 * found) / features.length;
console.log(`TOTAL ${found}/${features.length} = ${pct.toFixed(1)}%  ->  ${pct >= 95 ? "PASS" : "FAIL"} (D-022 needs 95%)`);
process.exit(pct >= 95 ? 0 : 1);
