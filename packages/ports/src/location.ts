import type { Crs } from "@lubiao/schema";

/** D-027: a fix is stored raw, with the CRS the device claims. */
export interface RawFix {
  lng: number;
  lat: number;
  accuracy: number;
  altitude?: number;
  speed?: number;
  course?: number;
  ts: number;
  device_id: string;
  assumed_crs: Crs;
}
export type Unsubscribe = () => void;

export interface LocationPort {
  subscribe(cb: (fix: RawFix) => void): Unsubscribe;
}
