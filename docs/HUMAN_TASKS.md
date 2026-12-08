# HUMAN_TASKS.md

## Open human tasks (MVP)

| ID | Task | Needed before | Status |
|---|---|---|---|
| HT-01 | Choose the permanent production origin: `<project>.pages.dev` or a purchased domain (D-031: the origin never changes after first install) | First real-device install (Task 12) | Open |
| HT-02 | Add GitHub Actions secrets and variables from `docs/ENVIRONMENT.md` (`DEXIE_CLOUD_URL_DEV`, `DEXIE_CLOUD_KEY_DEV`) | Task 3 | Open |
| HT-03 | Review and freeze `fixtures/crs-vectors.json` (O1); optionally supply an Amap key for 3 anchor pairs | Task 5 | Open |
| HT-04 | Review and freeze `fixtures/map-acceptance.json` (O2) | Task 7 | Open |
| HT-05 | Review the PROPOSED numbers in `docs/REQUIREMENTS.md` (REQ-LOC-04, REQ-LOC-05) | Task 9 | Open |
| HT-06 | NOAA declination for Nanjing and Hangzhou, 10–16 Dec 2026, into `fixtures/declination.json` (O6) | Task 9 | Open |
| HT-07 | Cloudflare account, Pages project, `wrangler login` | Task 12 | Open |
| HT-NAV-01 | Check that "Open in" for Amap, Baidu and Apple Maps lands on the right spot (Apple Maps coordinate system in China is unverified) | After Task 10 | Open |
| HT-BATCH | Real-device batches on Pixel 7, iPhone, iPad after Tasks 4, 9, 11 and 12 | Per task | Open |

## Decision challenges

Findings from the 2026-12 geo-data research (`docs/research/`). The build agent may not edit LOCKED decisions, so these are proposed amendments for the human to apply or reject.

- **D-018** (basemap source): add the verified facts. Amap, Baidu, Tencent and Google serve keyless raster-only tiles (PNG, labels baked in, nothing queryable; Amap supports `lang=en`); Tianditu returned 418; Mapbox, MapTiler and HERE returned 401/403. The Apple MapKit "401 from China" claim is still unverified. A user-initiated Amap "reference raster pack" self-hosted as PMTiles is a deferred option. The caching-terms waiver came from the project owner.
- **D-020** (required content): "A路与B路" junction names exist in no source (0 in OSM, Protomaps, Overture), so they are computed from the road graph at build time. Protomaps 4.15.2 shows metro stations and entrances from z16 and subway lines from z15, as plain unlabelled rail.
- **D-022** (toolchain): option A needs a custom subway style plus a small OSM transit overlay. If station labels are needed at z14, option C is required.
- **D-051** (facilities): build the index from raw OSM, not from tiles; parking loses 40 of 164 in Nanjing tiles.
- **D-031** (hosting): without a purchased domain the origin would be `<project>.pages.dev`. Accepting it as permanent overrides "custom domain bought by the human".
