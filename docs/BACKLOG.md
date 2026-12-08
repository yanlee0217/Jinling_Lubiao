# Backlog

Post-v1 candidates. Nothing here blocks v1 (see D-004, D-005). Items are ideas, not decisions; promote one by adding a D-number in DECISIONS.md.

## v1.1 candidates

### B-001 2.5D view (camera pitch and 3D buildings)

- **What:** a user-toggled tilted camera with extruded buildings (MapLibre `pitch` plus a `fill-extrusion` layer). Default stays north-up and flat (D-020 and the location docs).
- **Why:** helps landmark recognition ("which tower is that?") and orientation in dense areas such as Xinjiekou. It does nothing for core navigation, so it is not v1.
- **Status of data access (from the geo-data research session, Dec 2026):**
  - The candidate basemap sources all carry building footprints, and the schemas have height fields: Protomaps `buildings` (`height`, `min_height`), OpenMapTiles/OpenFreeMap `building` (`render_height`, `render_min_height`), and raw OSM (`height`, `building:levels`). The renders are in `docs/research/map-comparison/`.
  - **Not yet measured:** how many Nanjing and Hangzhou buildings actually have a height. Expect patchy coverage, in which case extrusions fall back to a default height and look wrong.
  - The Amap, Baidu, Tencent and Google data we pulled is raster only (flat tiles). It gives no height data and can't be extruded.
- **Open checks before committing to it:**
  1. Height or levels coverage per source in the 10 comparison scenes.
  2. Whether the chosen tile build (D-022 option A, B or C) keeps the height attributes.
  3. Frame rate, battery and pack size on a mid-range phone, since extrusions add draw cost and tile weight.
  4. Whether the pitched view interacts badly with the heading cone (LOC-13 tilt handling is about the phone, not the map camera, but check).
- **Priority:** P4 (polish), after M5 must-fly scope (D-056).
