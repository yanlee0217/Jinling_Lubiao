import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { computeJunctions, type NamedRoad } from "./lib/junctions.ts";
import { buildFacilities, type OsmElement } from "./lib/facilities.ts";
import { splitIntoChunks } from "./lib/manifest.ts";
import { lngLatToTile, openPack } from "./lib/pmtiles-node.ts";

// Usage: PROTOMAPS_DATE=20261207 PMTILES_BIN=/path/pmtiles node build-region.ts <region-id> [--no-facilities]
// Reads regions.json (D-021); writes packs/<id>/{basemap.pmtiles,junctions.json,facilities.json,manifest.json}.
const root = new URL("..", import.meta.url).pathname;
const id = process.argv[2];
if (!id) throw new Error("usage: build-region.ts <region-id>");
const date = process.env.PROTOMAPS_DATE;
const bin = process.env.PMTILES_BIN ?? "pmtiles";
if (!date) throw new Error("set PROTOMAPS_DATE (YYYYMMDD of a build at build.protomaps.com)");

const regions = JSON.parse(readFileSync(join(root, "regions.json"), "utf8")).regions as Array<{
  id: string;
  bboxes: [number, number, number, number][];
  maxzoom: { basemap: number };
}>;
const region = regions.find((r) => r.id === id);
if (!region) throw new Error(`unknown region ${id}`);
if (region.bboxes.length !== 1) throw new Error("multi-bbox regions are not supported yet");
const [w, s, e, n] = region.bboxes[0]!;
const out = join(root, "packs", id);
mkdirSync(out, { recursive: true });

const MAXZ = Math.min(region.maxzoom.basemap, 15); // Protomaps tiles stop at z15; deeper zooms overzoom
const basemap = join(out, "basemap.pmtiles");
const r = spawnSync(bin, ["extract", `https://build.protomaps.com/${date}.pmtiles`, basemap, `--bbox=${w},${s},${e},${n}`, `--maxzoom=${MAXZ}`], { stdio: "inherit" });
if (r.status !== 0) throw new Error("pmtiles extract failed");

// junctions: named roads from the z15 tiles covering the bbox (D-020)
const pack = openPack(basemap);
const [x0, y1] = lngLatToTile(w, s, MAXZ);
const [x1, y0] = lngLatToTile(e, n, MAXZ);
const roads: NamedRoad[] = [];
for (let x = x0; x <= x1; x++) {
  for (let y = y0; y <= y1; y++) {
    for (const f of await pack.tile(MAXZ, x, y)) {
      if (f.layer !== "roads" || typeof f.props.name !== "string") continue;
      if (f.props.kind !== "major_road" && f.props.kind !== "medium_road" && f.props.kind !== "minor_road") continue;
      const g = f.geometry as { type: string; coordinates: never };
      const lines = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? (g.coordinates as unknown[]) : [];
      roads.push({ name: f.props.name, lines: lines as [number, number][][] });
    }
  }
}
pack.close();
const junctions = computeJunctions(roads);
writeFileSync(join(out, "junctions.json"), JSON.stringify(junctions));
console.log(`junctions: ${junctions.length} from ${roads.length} road pieces`);

// facilities from raw OSM, not tiles (D-051)
if (!process.argv.includes("--no-facilities")) {
  const overpass = process.env.OVERPASS_URL ?? "https://maps.mail.ru/osm/tools/overpass/api/interpreter";
  const STEP = 0.1; // degrees per Overpass cell; the whole-city box times out
  const seen = new Map<string, OsmElement>();
  for (let cs = s; cs < n; cs += STEP) {
    for (let cw = w; cw < e; cw += STEP) {
      const bb = `${cs},${cw},${Math.min(cs + STEP, n)},${Math.min(cw + STEP, e)}`;
      const q = `[out:json][timeout:120];(
        nwr["amenity"~"^(toilets|drinking_water|pharmacy|atm|bicycle_rental|parking)$"](${bb});
        nwr["shop"="convenience"](${bb}); nwr["healthcare"="pharmacy"](${bb});
        nwr["railway"="subway_entrance"](${bb}); nwr["highway"="bus_stop"](${bb});
      );out center tags;`;
      let body: { elements: OsmElement[] } | undefined;
      for (let attempt = 0; attempt < 4 && !body; attempt++) {
        const res = await fetch(overpass, { method: "POST", body: new URLSearchParams({ data: q }) });
        if (res.ok) body = (await res.json()) as { elements: OsmElement[] };
        else await new Promise((r) => setTimeout(r, 4000 * (attempt + 1)));
      }
      if (!body) throw new Error(`overpass failed for cell ${bb}`);
      for (const el of body.elements) seen.set(`${el.type}/${el.id}`, el);
    }
  }
  const facilities = buildFacilities([...seen.values()]);
  writeFileSync(join(out, "facilities.json"), JSON.stringify(facilities));
  const counts: Record<string, number> = {};
  for (const f of facilities) counts[f.category] = (counts[f.category] ?? 0) + 1;
  console.log("facilities by category:", counts);
}

// manifest of 20 MiB checksummed chunks (D-021)
const files = ["basemap.pmtiles", "junctions.json", "facilities.json"].filter((f) => { try { return statSync(join(out, f)).isFile(); } catch { return false; } });
const manifest = {
  id,
  version: date,
  sources: { basemap: `Protomaps build ${date} (OpenStreetMap, ODbL)`, facilities: "OpenStreetMap via Overpass (ODbL)" },
  files: files.map((name) => ({ name, chunks: splitIntoChunks(readFileSync(join(out, name))).refs })),
};
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 1));
console.log("wrote", join(out, "manifest.json"));
