# REQUIREMENTS.md — MVP subset (M0–M4)

Precedence: below DECISIONS.md and GLOSSARY.md (see DECISIONS.md). Each line has an ID, the decision it implements and its verification type: **U** unit/property, **I** integration, **E** end-to-end, **O** oracle check at pack build, **H** human check. Every test cites its ID; spec-lint fails on dangling IDs.

Status: lines marked **PROPOSED** carry numbers chosen by the spec writer from research and must be reviewed by the human before the task that depends on them.

## PWA and network

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-PWA-01 | After one online visit, a cold reload with all network blocked serves the app shell | D-010, D-040 | E |
| REQ-PWA-02 | A new build is staged but never reloads an open page; it applies only when the user taps "Update available" | D-015 | E |
| REQ-NET-01 | At runtime the app contacts only: own origin, Dexie Cloud, gateway, Open-Meteo (plus https image elements); any other request fails the e2e run | D-013 | E |
| REQ-NET-02 | Tests abort when an origin or Dexie URL is a production value | D-042 | U |

## Process

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-PROC-01 | `pnpm spec:lint` fails on a dangling `D-`/`REQ-` ID, on a requirement with no verification and on a test file that cites no requirement | D-043 | U |

## Coordinates

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-CRS-01 | `toWgs84` from `gcj02` is within 2 m of the reference for every vector in `fixtures/crs-vectors.json` | D-016 | U |
| REQ-CRS-02 | Points outside the China bounding box are returned unchanged | D-016 | U |
| REQ-CRS-03 | wgs84 -> gcj02 -> wgs84 round trip is within 2 m for Nanjing and Hangzhou points | D-016 | U (property) |

## Map and packs

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-MAP-01 | At least 95% of the features in `fixtures/map-acceptance.json` are found in the decoded pack within 150 m with the correct Chinese name | D-020, D-022 | O |
| REQ-MAP-02 | Computed junction names follow "A路与B路" | D-020 | U |
| REQ-MAP-03 | With all network blocked the map renders from the local pack | D-018, D-029 | E |
| REQ-MAP-04 | Chinese labels are drawn with system fonts; no CJK glyph PBFs are shipped | D-019 | I |
| REQ-MAP-05 | Facilities coverage per D-051 category is measured and recorded in `docs/PROGRESS.md` | D-051 | O |

## Location

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-LOC-01 | The fake location port replays a GPX track with a controllable clock | D-064 | U |
| REQ-LOC-02 | The dev flag shifts each replayed fix by the WGS-84 to GCJ-02 offset | D-064 | U |
| REQ-LOC-03 | `clockPosition(bearing, heading)` returns 1..12; a Place due east while heading north is 3 | D-062 | U |
| REQ-LOC-04 | Freshness is one of fresh, stale, low-accuracy, no-fix. **PROPOSED:** no-fix when there is no fix or its age > 300 s; stale when age > 15 s; low-accuracy when age <= 15 s and accuracy > 50 m; otherwise fresh | D-062 | U |
| REQ-LOC-05 | The heading cone is hidden or frozen when abs(beta) is in 75..105 degrees unless the source is GPS course. **PROPOSED**, from the council note | D-062 | U |
| REQ-LOC-06 | Declination for Nanjing and Hangzhou matches `fixtures/declination.json` within 0.1 degrees; the WMM validity date is asserted at runtime | D-061 | U |
| REQ-LOC-07 | iPad shows its estimate with an "approximate" label plus a manual "I am here" pin | D-063 | E, H |
| REQ-LOC-08 | A "Dot looks offset?" action changes the device `location_crs`; raw fixes are kept | D-027 | I |

## Places and import

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-IMPORT-01 | An item with no `crs` (item or file level) is rejected with an error telling the sender to add `crs`; nothing is written | D-016 | U, E |
| REQ-IMPORT-02 | The import preview has a `crs` toggle that moves the previewed pin | D-016 | E |
| REQ-IMPORT-03 | Latitude outside -90..90 or swapped coordinate order is rejected | D-016 | U |
| REQ-PLACE-01 | An imported Place survives reload and app kill | D-040 | I |
| REQ-PLACE-02 | A double-tapped import creates one record | D-040 | I |
| REQ-PLACE-03 | Open-in links are built from stored WGS-84 with each target's coordinate system stated | D-017 | U; H (HT-NAV-01) |

## Readiness

| ID | Requirement | Decision | Verify |
|---|---|---|---|
| REQ-READY-01 | A corrupt chunk is rejected by checksum and refetched | D-021 | I |
| REQ-READY-02 | An interrupted download resumes without refetching verified chunks | D-021 | I |
| REQ-READY-03 | The old pack is never deleted before the new one verifies | D-021 | I |
| REQ-READY-04 | `navigator.storage.persist()` status and free space are shown | D-029 | E, H |
| REQ-READY-05 | Manual export (JSON + GeoJSON) round-trips through import | D-045 | I |
