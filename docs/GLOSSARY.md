# GLOSSARY.md — Jinling Lubiao 金陵路标 (v2)

One term, one meaning. Code, docs, API fields and UI copy MUST use these
terms. Do not introduce synonyms (do not write "POI", "marker", "waypoint",
"ROI", "photo", "attachment" or "version" for the things below).

| Term | Meaning | Code name | Notes |
|------|---------|-----------|-------|
| Place | A point the user cares about (restaurant, trailhead, venue, shop). The "pin". | `Place` | WGS-84 `[lng,lat]`, category, status, bilingual name/address, optional `starts_at`/`ends_at` |
| Area | A polygon or circle region of interest (park, district, hiking zone). | `Area` | Created by import or a circle around a point (no touch polygon drawing in v1) |
| Trail | A line (hike, ride route) with elevation derived from the terrain pack. | `Trail` | D-060. Has a trailhead, stats, profile |
| Facility | A read-only amenity from a region pack (toilet, convenience store, metro entrance...). | `Facility` | D-051. Not a Place until promoted |
| Note | A Markdown document linked to Places, Areas or Trails. | `Note` | D-025 |
| NoteRevision | An immutable saved body of a Note. | `NoteRevision` | Append-only |
| Link | A reference to an external page (review, social post, booking, photo album) with saved title and snippet. | `Link` | D-035. Pages are never fetched or embedded; only an optional `preview_url` image is rendered (D-026) |
| Visit | A record the user was at a Place or Area at a time. | `Visit` | Explicit check-in or user-confirmed suggestion |
| Breadcrumb | One recorded location sample, opt-in. | `Breadcrumb` | Foreground only |
| Fix | One raw location reading from a device. | `Fix` | Stored raw with `assumed_crs` |
| Proposal | An agent-submitted candidate Place/Trail/Area/Note awaiting the user's decision. | `Proposal` | D-033 |
| Inbox | The list of pending Proposals shown in the app. | — | Backed by the gateway |
| Gateway | The Cloudflare Worker + D1 that receives proposals and serves trip context. | — | D-030. No access to user data |
| Trip context | The static document agents may read: regions, interests, constraints, contract. | `TripContext` | D-034 |
| Chronicle | The append-only log of changes used for "What's new" and Recap. | `ChronicleEvent` | D-028. NOT version control |
| Recap | UI view of Visits, notes and trails by day and on the map. | — | Built from Visits + Chronicle |
| Region pack | A downloadable offline bundle for a region: basemap, terrain, facilities index. | `RegionPack` | D-021 |
| Chunk | A checksummed piece (≤ 20 MiB) of a pack file. | `PackChunk` | Enables resume |
| Readiness | The screen that verifies the device is ready for offline use. | — | Packs, storage, persist, sync, install, connectivity check |
| Calibration | The check that the device dot matches the map at a known landmark. | — | D-027. Sets `location_crs` |
| Device | One installed copy of the app. | `device_id` | ULID generated at first run, device-local |
| Sync | Exchange of synced data between devices via Dexie Cloud. | — | D-024 |
| App version | Release version of the code (semver) and DB schema version. | `APP_VERSION`, `SCHEMA_VERSION` | The only meaning of "version" in code |
| Agent (external) | Muse, Grok Bot or any other tool using the gateway. | — | Export-only (D-034) |
| Build agent | The autonomous coding agent that builds this repo. | — | Follows `AGENTS.md` |
| Human | The owner of the trip and this repo. | — | Performs `HUMAN_TASKS.md` |

Place categories (closed enum): `food`, `sight`, `hike`, `cycle`,
`shop_gift`, `transport`, `lodging`, `event`, `facility`, `other`.

Place status (closed enum): `idea`, `planned`, `visited`, `skipped`.

Link kinds (closed enum): `review`, `social`, `booking`, `official`, `map`,
`photo`, `video`, `other`.

Proposal kinds (closed enum): `place`, `trail`, `area`, `note`.

Coordinate reference systems (closed enum): `wgs84`, `gcj02`, `bd09`.

Freshness states of a location fix (closed enum): `fresh`, `stale`,
`low_accuracy`, `no_fix`. Thresholds live in REQUIREMENTS.

Coordinate order everywhere: `[lng, lat]`. UI text for humans may show
"lat, lng" but only through one formatting helper.

Identifier format: ULID strings, generated client-side (gateway proposals use
the gateway's own ULIDs).

Timestamp format: ISO-8601 with offset, e.g. `2026-12-05T14:03:22+08:00`.
Sync ordering uses internal logical clocks, which are not display timestamps.

Bilingual text: `{zh?: string, en?: string}`, at least one present (D-038).
