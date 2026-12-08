import { z } from "zod";
import { CrsSchema, LngLatSchema, NameSchema } from "./place";

export const ImportItemSchema = z.object({
  name: NameSchema,
  coordinates: LngLatSchema,
  crs: CrsSchema.optional(),
  source_url: z.string().url().optional(),
  provider: z.string().optional(),
  precision: z.enum(["entrance", "building", "area", "approximate"]).optional(),
});
export type ImportItem = z.infer<typeof ImportItemSchema>;

export const ImportFileSchema = z
  .object({ crs: CrsSchema.optional(), items: z.array(ImportItemSchema).min(1) })
  .superRefine((file, ctx) => {
    file.items.forEach((item, i) => {
      if (!item.crs && !file.crs) {
        ctx.addIssue({
          code: "custom",
          path: ["items", i, "crs"],
          message: "crs is missing: add crs (wgs84, gcj02 or bd09) to this item or to the file",
        });
      }
    });
  });
export type ImportFile = z.infer<typeof ImportFileSchema>;
