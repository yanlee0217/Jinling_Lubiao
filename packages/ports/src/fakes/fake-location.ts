import { fromWgs84 } from "@lubiao/geo";
import type { Clock } from "../clock";
import type { LocationPort, RawFix, Unsubscribe } from "../location";

export interface FakeLocationOptions {
  /** D-064(c): report GCJ-02 coordinates while claiming wgs84, like an offsetting device. */
  gcjShift?: boolean;
  /** D-064(d): move the whole track so it starts at this [lng, lat]. */
  teleport?: [number, number];
  accuracy?: number;
  device_id?: string;
}

interface Pt {
  lng: number;
  lat: number;
  ts: number;
}

function parseGpx(gpx: string): Pt[] {
  const pts: Pt[] = [];
  for (const m of gpx.matchAll(/<trkpt\s+lat="([^"]+)"\s+lon="([^"]+)"[^>]*>([\s\S]*?)<\/trkpt>/g)) {
    const time = /<time>([^<]+)<\/time>/.exec(m[3] ?? "");
    if (!time) throw new Error("GPX trkpt without <time>");
    pts.push({ lat: Number(m[1]), lng: Number(m[2]), ts: Date.parse(time[1]!) });
  }
  if (pts.length === 0) throw new Error("GPX has no track points");
  return pts;
}

/** Replays a GPX track: each point is emitted once the clock reaches its timestamp. */
export class FakeLocationPort implements LocationPort {
  private readonly pts: Pt[];
  constructor(
    gpx: string,
    private readonly clock: Clock,
    private readonly opts: FakeLocationOptions = {},
  ) {
    const raw = parseGpx(gpx);
    const first = raw[0]!;
    const dLng = opts.teleport ? opts.teleport[0] - first.lng : 0;
    const dLat = opts.teleport ? opts.teleport[1] - first.lat : 0;
    this.pts = raw.map((p) => ({ ...p, lng: p.lng + dLng, lat: p.lat + dLat }));
  }

  subscribe(cb: (fix: RawFix) => void): Unsubscribe {
    let next = 0;
    const emit = (now: number) => {
      while (next < this.pts.length && this.pts[next]!.ts <= now) {
        const p = this.pts[next++]!;
        const [lng, lat] = this.opts.gcjShift ? fromWgs84([p.lng, p.lat], "gcj02") : [p.lng, p.lat];
        cb({ lng, lat, accuracy: this.opts.accuracy ?? 5, ts: p.ts, device_id: this.opts.device_id ?? "fake", assumed_crs: "wgs84" });
      }
    };
    const off = this.clock.onTick(emit);
    emit(this.clock.now());
    return off;
  }
}
