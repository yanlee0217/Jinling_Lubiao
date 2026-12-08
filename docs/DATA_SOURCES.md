# DATA_SOURCES.md — Geo data streams for Jinling Lubiao 金陵路标

Authority: D-061. No data source may be used unless it has a row here. Each
row says where the data comes from, its licence/terms, how it works offline,
its coordinate system, and its verification status.

Status legend: **VERIFIED** = confirmed from the cited source in this project's
research (2026-12). **UNVERIFIED** = believed but not confirmed; the named
spike or human check settles it. Never treat UNVERIFIED as fact.

All stored coordinates are WGS-84 (D-016). The user wants these streams
because a traveller needs them: base map, terrain, trails, transit, nearby
facilities, "where am I" names, weather, and links to others' reviews.

## 1. Streams used in v1

| # | Stream | Purpose | Primary source | Licence / terms | Offline treatment | Status |
|---|--------|---------|----------------|-----------------|-------------------|--------|
| 1 | Basemap vectors: roads, street names, admin names, water, parks, buildings, rail and metro lines, stations | Context map; Chinese names; metro/HSR lines | OpenStreetMap via Protomaps basemap extract (fallback Planetiler/OpenMapTiles, D-022) | ODbL; attribution required | PMTiles basemap in region pack, rendered by MapLibre | VERIFIED: Protomaps is built on OSM, carries railway features and railway stations (rail has NO `highspeed` key: HSR must be derived from `railway=rail` plus `usage`/`service`/name tags), includes `name:xx` translations (41 languages). MEASURED 2026-12 (research): Protomaps 4.15.2 draws metro as plain unlabelled rail, stations and entrances from z16, subway lines from z15; "A路与B路" junction names exist in no source (0 in OSM, Protomaps, Overture), so they are computed from the road graph at build time; `name:en` is on only 18% of Nanjing roads. UNVERIFIED: acceptance-set pass rate → spike S-01 |
| 2 | Terrain elevation (DEM) | Hillshade, contours, elevation at my position, trail profiles | Mapterhorn terrain PMTiles (Copernicus GLO-30 30 m base, global to about z12, Terrarium WebP) | Open data, attribution required (see mapterhorn.com/attribution) | Extract bbox into region pack; hillshade by MapLibre; contours by `maplibre-contour` on device | VERIFIED: Mapterhorn is free PMTiles with GLO-30 global base and heights relative to mean sea level. UNVERIFIED: DSM/canopy bias on forested trails; contour-from-PMTiles wiring → spike S-03 |
| 2b | Terrain fallback | Same | AWS Open Data "Terrain Tiles" (Mapzen), Terrarium PNG, zooms 0–15 | Free; per-source attribution required (tilezen/joerd attribution list) | Download tiles for the bbox into the pack | VERIFIED: public S3 bucket, no key |
| 3 | Trails | Hiking and riding routes with elevation | (a) OSM paths/tracks/route relations inside the basemap pack (display only); (b) GPX/KML files or agent Proposals with source URL | Per source; the app does not scrape hiking apps or sites | Stored as Trail LineStrings; elevation re-sampled from stream 2 | VERIFIED: Chinese hiking apps often export GCJ-02 or BD-09 tracks, so import must declare `crs`. UNVERIFIED: OSM trail coverage around Nanjing/Hangzhou (Overpass was unreachable from the sandbox) → measure in S-01 |
| 4 | Transit geometry | See metro and HSR lines/stations, find the nearest station or entrance | OSM rail/subway features in streams 1 and 5 | ODbL | In pack | UNVERIFIED coverage (S-01). Timetables, tickets and live status are out of scope (D-004); record tickets as Place times or Notes and use Links |
| 5 | Facilities and amenities | "Facilities nearby" | OSM amenity/shop/railway tags compacted into a per-region `facilities` index (D-051) | ODbL | In pack, loaded into an in-memory spatial index | MEASURED 2026-12: facilities survive into Protomaps/OMT at near-parity with raw OSM except parking (40 of 164 in Nanjing), so the index is built from raw OSM, not tiles. Other counts per category are recorded in S-01; agents may add Places with category `facility` |
| 6 | Admin boundaries and street names for "where am I" | Offline reverse lookup (district, street) | OSM admin boundaries and named roads from the basemap pack | ODbL | Point-in-polygon + nearest named road on device | UNVERIFIED (S-01) |
| 7 | Place names, bilingual | Chinese + English names/addresses | OSM `name`, `name:zh`, `name:en` where present; user/agent text for Places; pinyin generated on-device | ODbL for OSM names | Stored as `{zh, en}` (D-038); no machine translation | VERIFIED approach; English coverage UNVERIFIED |
| 8 | Search | Find a pin or named feature offline | Index of pack feature names (Chinese + pinyin) and the user's Places | — | In pack (D-057 budget permitting) | P1; no online geocoder in v1 |
| 9 | Weather and air quality | Plan hikes/rides | Open-Meteo forecast and air-quality APIs | Free for non-commercial use, under 10,000 calls/day, no key, CC BY 4.0 attribution | Online only, optional; last response cached with timestamp | VERIFIED terms. UNVERIFIED reachability from China (D-014) |
| 10 | Sunrise/sunset | Hike timing | Computed on device from lat/lng/date | — | Fully offline | General knowledge; library choice by builder |
| 11 | Magnetic declination | Convert compass heading to true north | World Magnetic Model 2025 (NOAA/BGS), valid through 2029-12-31, computed on device | Public | Coefficients vendored in the repo; runtime asserts the model's validity date | VERIFIED model validity. UNVERIFIED: whether the npm `geomagnetism` package ships WMM2025 coefficients (a similar package ships WMM2020, valid 2020–2025) → builder must verify or vendor NOAA's WMM2025 coefficients. Expected declination at Nanjing is about −6° (council computation; confirm against NOAA's calculator, human task O6) |
| 12 | Time zone | Day boundaries | China uses one zone, UTC+8 | — | Device clock | General knowledge |
| 7b | POI enrichment (optional, post-v1) | Brands, hotels, sights | Overture Maps Places (via DuckDB) | CDLA-Permissive / ODbL per theme; attribution | Not in v1 pack | MEASURED 2026-12: richer than OSM for brands, hotels and sights; no clean zh/en names; duplicates; weak on pharmacies and convenience stores |
| 13 | Reviews, photos, social posts | Others' opinions and pictures | Links to providers (D-035); user or agent supplies title/snippet | Provider terms; page never fetched; `preview_url` image loaded from provider at view time | Saved text; viewed images in capped device cache (D-026, D-065) | VERIFIED approach (D-026) |
| 14 | Navigation hand-off | Turn-by-turn in other apps | Amap URI, Baidu Maps URI, Apple Maps URL, Google Maps URL | Provider URL schemes | Links generated on device | VERIFIED: Amap URI supports `coordinate=wgs84`; Baidu URLs accept a `coord_type` of `wgs84`. UNVERIFIED: Apple Maps coordinate expectation in China → HT-NAV-01 |

## 2. Deliberately not used in v1

| Stream | Why not |
|--------|---------|
| Amap/Baidu/Tencent/Tianditu tiles or POI APIs | GCJ-02/BD-09 offset against GPS, online-first, key registration from overseas unverified (D-018). Amap now offers an English world-map service; revisit post-v1 as optional online enrichment. MEASURED 2026-12: Amap, Baidu, Tencent and Google serve keyless raster tiles only (PNG, labels baked in, nothing queryable); Tianditu returned 418. See `docs/research/` |
| Apple MapKit JS | Needs a paid developer account; reports of 401 from mainland China; no offline use found |
| Satellite/aerial imagery | Offset traps (GCJ-02 imagery vs WGS-84 GPS); size; not needed |
| Live traffic, live transit, bike-share availability | No offline value; no reliable open source |
| Train timetables / 12306 | No public API; ticketing is out of scope (D-004) |
| Scraping review sites or hiking platforms | Terms risk; users and agents provide Links and GPX instead |

## 3. Policy notes

- The app is for the owner's personal use and is not to be publicly
  distributed. Map content regulations in China concern published maps; this
  is flagged in `docs/CHINA_AND_PLATFORM_CAVEATS.md` (to be written).
- OSM attribution and each terrain source's attribution must appear on the
  map screen and in an About screen.
- Every pack records the dates of its source extracts (D-021).
