# Amap tile dump (research, not part of the app)

Reference-only raster capture of Amap's Nanjing urban core, used to compare what a commercial map draws against the open sources. It is not a data source for the app: the tiles are flat PNGs with labels, pins and metro symbols baked into the pixels, so nothing can be queried, counted or turned into geometry (D-018). Commercial caching terms were knowingly waived by the project owner for this research.

## What was fetched

| Item | Value |
|---|---|
| Source | `wprd0N.is.autonavi.com/appmaptile?x=&y=&z=&lang=zh_cn&size=1&scl=1&style=7` (keyless) |
| Bounding box | lat 31.95–32.15, lon 118.65–118.95 (urban core) |
| Zoom range | z8–z16 complete; z17 partial (1,360 tiles, not completed on purpose) |
| Language | Chinese labels (`zh_cn`); English (`lang=en`) not downloaded |
| Date | 2026-12-08 |
| Size | about 58 MB for all of it |
| Tiles on disk | z8: 2, z9: 4, z10: 4, z11: 9, z12: 20, z13: 56, z14: 180, z15: 666, z16: 2,411, z17: 1,360 |
| Throttling | None seen: no 403, 418 or 429 responses at about 4 tiles a second with 4 workers |

## Known gaps

z8–z16 has 3,406 tiles in the box and 3,352 are saved. The other 54 are blank tiles (open water or empty land). Amap returns a valid 179-byte PNG for them, and `dump.py` rejects anything under 200 bytes, so they were counted as errors. They show up as grey squares in the mosaics, mostly over the Yangtze. This was checked by fetching one tile directly. If the set is ever used for more than viewing, lower the size threshold and re-run (existing tiles are skipped).

## Files here

- `z12.png`, `z14.png`: stitched mosaics at full size
- `z14_view.png`: z14 downscaled for viewing
- `z16_overview.png`: z16 downscaled (the 14336 x 11264 original is 88 MB and is not in the repo)
- `tools/dump.py`: downloader. Usage: `python3 -I dump.py OUT_DIR ZMAX LANG` (8 workers is too many; it uses 4, sleeps 0.25 s per tile, retries 4 times, stops after 8 consecutive 403/418/429 responses, resumes by skipping tiles that exist)
- `tools/stitch.py`: `python3 -I stitch.py TILES_DIR Z OUT.png`

## Where the raw tiles are

`/tmp/claude-1000/s/741547890989/scratchpad/amap-dump/tiles_zh/` (58 MB). This is a scratch location and may be cleared. They are deliberately not in git. If they should be kept, move them to a durable place outside the repo.

## What this does and does not tell us

- Amap draws far more than the open sources: POI pins, building and scenic names, numbered metro exits, hotels and bus stops.
- That richness cannot be reused. There is no route from these tiles into MapLibre or PMTiles, and the coordinates are GCJ-02.
- To measure whether the app's required content exists (D-020, D-051), count features in the open data (OSM, Protomaps, Overture). Amap would only become countable data through its POI web API, which needs a registered key. See `docs/research/map-comparison/` for the side-by-side renders.
