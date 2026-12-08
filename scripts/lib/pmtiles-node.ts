import { closeSync, openSync, readSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles, type Source, type RangeResponse } from "pmtiles";

class NodeFileSource implements Source {
  private fd: number;
  private path: string;
  constructor(path: string) {
    this.path = path;
    this.fd = openSync(path, "r");
  }
  getKey() {
    return this.path;
  }
  async getBytes(offset: number, length: number): Promise<RangeResponse> {
    const buf = Buffer.alloc(length);
    const n = readSync(this.fd, buf, 0, length, offset);
    return { data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + n) as ArrayBuffer };
  }
  close() {
    closeSync(this.fd);
  }
}

export interface TileFeature {
  layer: string;
  props: Record<string, string | number | boolean>;
  /** GeoJSON geometry in [lng, lat] */
  geometry: { type: string; coordinates: unknown };
}

export function openPack(path: string) {
  const src = new NodeFileSource(path);
  const pm = new PMTiles(src);
  return {
    header: () => pm.getHeader(),
    async tile(z: number, x: number, y: number): Promise<TileFeature[]> {
      const t = await pm.getZxy(z, x, y);
      if (!t) return [];
      let buf = Buffer.from(t.data);
      if (buf[0] === 0x1f && buf[1] === 0x8b) buf = gunzipSync(buf);
      const vt = new VectorTile(new PbfReader(buf));
      const out: TileFeature[] = [];
      for (const [layer, l] of Object.entries(vt.layers)) {
        for (let i = 0; i < l.length; i++) {
          const f = l.feature(i);
          const g = f.toGeoJSON(x, y, z).geometry;
          out.push({ layer, props: f.properties as TileFeature["props"], geometry: g as TileFeature["geometry"] });
        }
      }
      return out;
    },
    close: () => src.close(),
  };
}

export function lngLatToTile(lng: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return [x, y];
}
