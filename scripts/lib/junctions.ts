export interface NamedRoad {
  name: string;
  /** polylines in [lng, lat] */
  lines: [number, number][][];
}
export interface Junction {
  name: string;
  lngLat: [number, number];
}

type Pt = [number, number];
const EPS = 1e-9;

function intersect(p: Pt, p2: Pt, q: Pt, q2: Pt): Pt | null {
  const r = [p2[0] - p[0], p2[1] - p[1]];
  const s = [q2[0] - q[0], q2[1] - q[1]];
  const den = r[0]! * s[1]! - r[1]! * s[0]!;
  if (Math.abs(den) < EPS) return null;
  const t = ((q[0] - p[0]) * s[1]! - (q[1] - p[1]) * s[0]!) / den;
  const u = ((q[0] - p[0]) * r[1]! - (q[1] - p[1]) * r[0]!) / den;
  const tol = 1e-7;
  if (t < -tol || t > 1 + tol || u < -tol || u > 1 + tol) return null;
  return [p[0] + t * r[0]!, p[1] + t * r[1]!];
}

/** D-020: no source carries "A路与B路" names, so they are computed from named road geometry. */
export function computeJunctions(roads: NamedRoad[]): Junction[] {
  const CELL = 0.002;
  const grid = new Map<string, { name: string; a: Pt; b: Pt }[]>();
  for (const r of roads) {
    for (const line of r.lines) {
      for (let i = 0; i + 1 < line.length; i++) {
        const a = line[i]!, b = line[i + 1]!;
        const seg = { name: r.name, a, b };
        const x0 = Math.floor(Math.min(a[0], b[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0]) / CELL);
        const y0 = Math.floor(Math.min(a[1], b[1]) / CELL), y1 = Math.floor(Math.max(a[1], b[1]) / CELL);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
          const k = `${x}:${y}`;
          (grid.get(k) ?? grid.set(k, []).get(k)!).push(seg);
        }
      }
    }
  }
  const found = new Map<string, Junction>();
  for (const segs of grid.values()) {
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const s = segs[i]!, t = segs[j]!;
      if (s.name === t.name) continue;
      const p = intersect(s.a, s.b, t.a, t.b);
      if (!p) continue;
      const [n1, n2] = s.name < t.name ? [s.name, t.name] : [t.name, s.name];
      // dedupe pieces of the same pair within about 25 m
      const id = `${n1}|${n2}|${Math.round(p[0] / 0.00025)}|${Math.round(p[1] / 0.00025)}`;
      if (!found.has(id)) found.set(id, { name: `${n1}与${n2}`, lngLat: p });
    }
  }
  return [...found.values()];
}
