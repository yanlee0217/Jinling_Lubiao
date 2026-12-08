import { z } from "zod";

export const CrsSchema = z.enum(["wgs84", "gcj02", "bd09"]);
export type Crs = z.infer<typeof CrsSchema>;

export const NameSchema = z.object({ zh: z.string().min(1).optional(), en: z.string().min(1).optional() });
export type Name = z.infer<typeof NameSchema>;

/** [lng, lat]; latitude is validated so swapped [lat, lng] for China (lat > 90) is rejected. */
export const LngLatSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
export type LngLat = z.infer<typeof LngLatSchema>;

export const PlaceSchema = z.object({
  id: z.string().min(1),
  name: NameSchema,
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  source_url: z.string().url().optional(),
  provider: z.string().optional(),
  source_crs: CrsSchema,
  precision: z.enum(["entrance", "building", "area", "approximate"]).optional(),
  verified_on: z.string().optional(),
  status: z.enum(["confirmed", "candidate", "rejected"]).default("candidate"),
});
export type Place = z.infer<typeof PlaceSchema>;

export const FACILITY_CATEGORIES = [
  "toilet", "drinking_water", "convenience", "pharmacy", "atm",
  "metro_entrance", "bus_stop", "bike_rental", "parking",
] as const;

export const FacilitySchema = z.object({
  id: z.string().min(1),
  category: z.enum(FACILITY_CATEGORIES),
  name: NameSchema,
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
});
export type Facility = z.infer<typeof FacilitySchema>;
