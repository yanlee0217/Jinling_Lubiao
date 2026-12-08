import type { Unsubscribe } from "./location";

export interface Heading {
  /** degrees clockwise from magnetic north for "compass", from true north for "course" */
  degrees: number;
  source: "compass" | "course";
  /** device tilt used by the cone-hiding rule (REQ-LOC-05) */
  beta?: number;
  /** estimated compass accuracy in degrees */
  accuracy?: number;
}
export interface HeadingPort {
  subscribe(cb: (h: Heading) => void): Unsubscribe;
}
