# PROGRESS.md

Running record of choices, evidence and deviations (D-022, D-041).

## 2026-12-08

- Branch `mvp` created from the spec-pack commit. Plan: `docs/superpowers/plans/2026-12-08-mvp.md`.
- Research (not part of the app): `docs/research/map-comparison/` (side-by-side renders) and `docs/research/amap-dump/` (Amap raster reference, z8–z16, urban core).
- Verdict from research: OSM is semantically sufficient for v1; commercial maps are richer in POIs but are raster-only. See HUMAN_TASKS "Decision challenges" for the proposed amendments to LOCKED decisions.
- Tile toolchain (D-022): not yet chosen; recorded here after S-01 (Task 7).
- Deviation: the `Facility` schema is defined in Task 1, not later, because Tasks 7 and 9 both consume it.

## S-01 / Task 7 evidence (2026-12-08, Protomaps build 20261207, option A)

- Extracts: `nanjing-eval` 15 MB, `hangzhou-eval` 17 MB at maxzoom 15 (Protomaps tiles stop at z15; z16 overzooms).
- Draft oracle (`fixtures/map-acceptance.json`, Wikidata-sourced, stations and districts only): Nanjing 15/15, Hangzhou 9/10 (misses 凤起路站) = 90%, below D-022's 95%. The oracle has no streets, junctions or metro lines (Wikidata has no coordinates for them), so it does not yet judge the D-020 risks. Human must add them (HT-04).
- Hangzhou 火车东站站 naming trap resolved by accepting an optional trailing 站.
- Computed junctions: 7,367 in Nanjing; some names repeat (likely dual carriageways more than 25 m apart).
- Tiles carry `buildings.height` (relevant to backlog B-001).
- Toolchain choice: option A is provisionally kept; not final until HT-04 supplies streets, junctions and metro lines.
- Facilities (raw OSM via Overpass, Nanjing eval bbox, REQ-MAP-05): 4,562 total — bus_stop 2,371; parking 1,081; metro_entrance 449; toilet 256; bike_rental 201; convenience 113; atm 50; pharmacy 36; drinking_water 5. 2,824 have a Chinese name, 131 an English name. Drinking water is very thin (5).
