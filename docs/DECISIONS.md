# DECISIONS.md — Jinling Lubiao 金陵路标 (v2)

**Highest-precedence document in the repo.** If any other document contradicts
this one, this one wins; the agent then fixes the other document in the same
commit and records it in `docs/PROGRESS.md`.

Document precedence (highest first):
1. `docs/DECISIONS.md`
2. `docs/GLOSSARY.md`
3. `docs/REQUIREMENTS.md`
4. `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/AGENT_API.md`, `docs/DATA_SOURCES.md`
5. `docs/TEST_PLAN.md`, `docs/BACKLOG.md`
6. `docs/DESTINATIONS.md` (human-supplied input data, not a rule document)
7. Code comments, READMEs

Rules for this file:
- Each decision has an ID `D-NNN` and status `LOCKED` or `OPEN`.
- `LOCKED` decisions must not be changed by the build agent. If one is
  impossible to implement, stop that task and add an entry to
  `docs/HUMAN_TASKS.md` under "Decision challenges".
- `OPEN` decisions each have a **Default**. The agent proceeds with the
  default and never blocks waiting for an answer.
- Other docs refer to decisions by ID and never restate them.
- v2 rewrote decisions in place. IDs are stable. The reports in
  `docs/council/` were written against v1 and are NON-NORMATIVE: never take
  requirements from them directly.

---

## 1. Product framing

**D-001 (LOCKED) Product.** Name: **Jinling Lubiao (金陵路标)**; short name "Lubiao"; repo slug `jinling-lubiao`; the first trip is titled "Jinling" (title is data, not code, per D-003). A single-user, multi-device, offline-first travel
companion: map-centred tour guide + guidebook + travel log. One person. No
account system. The app is fully usable with no login; a one-time email code
per device may be entered in Settings to turn on sync (D-024).

**D-002 (LOCKED) Trip scope.** The app models ONE ongoing trip. No multi-trip
entity. Trip dates are not configured; "days" are derived from timestamps in
the device's local time (China is one time zone, UTC+8).

**D-003 (LOCKED) Region-agnostic.** No code path may hardcode Nanjing,
Hangzhou or any city. Geography enters only through `regions.json` (D-021).
Nanjing and the Nanjing–Hangzhou corridor are the *evaluation fixtures*.

**D-004 (LOCKED) Out of scope for v1.** Turn-by-turn navigation or routing;
live transit times or ticketing; payments; multi-user or sharing; push
notifications; background location tracking; machine translation; social
features; storing, uploading or hosting photos or any other binary media (D-026);
satellite imagery.

**D-005 (LOCKED) Priority order.** When effort or time must be traded off, the
order is: (P0) correct, offline map and user location with context cues
(D-027, D-062); (P1) Places, Trails, Areas and import; (P2) notes and Visits;
(P3) sync and agent gateway; (P4) Recap and polish. Milestones (D-090)
follow this order except where dependencies force otherwise.

## 2. Platform

**D-010 (LOCKED) Delivery.** Installable PWA. No native wrapper, no app store.

**D-011 (LOCKED) Supported targets.** Latest iOS/iPadOS Safari installed to
the Home Screen, and latest Android Chrome installed PWA. No older-OS support
work. Desktop browsers are for development only.
- iPhone: cellular, has GPS. iPad: **Wi-Fi only, has no GPS** (D-063).
  Android: make and model recorded in `docs/DESTINATIONS.md` when known.
- Connectivity in the field is a roaming SIM (phones) plus hotel Wi-Fi.

**D-012 (LOCKED) Stack.** TypeScript (strict), React, Vite, `vite-plugin-pwa`
(Workbox `injectManifest`), Dexie and `dexie-cloud-addon`, MapLibre GL JS with
the `pmtiles` protocol plugin and `maplibre-contour`, Zod (single schema
package, D-039), Vitest, Playwright (WebKit + Chromium), pnpm. Gateway:
Cloudflare Worker (TypeScript, Hono) with D1. Node: current LTS pinned in
`.nvmrc`. Any dependency outside this list needs a one-line justification in
`docs/PROGRESS.md`.

**D-013 (LOCKED) Runtime network allow-list.** At runtime the app may contact
ONLY: (1) its own origin (D-031); (2) Dexie Cloud (sync, D-024); (3) the
gateway (D-030); (4) Open-Meteo for optional weather/air-quality enrichment
(D-061). Single exception: image elements may load `https` image URLs from
any host (D-026, D-035). Everything else is forbidden at runtime: CDNs, web
fonts, analytics, Google/Amap/Baidu/Tencent SDKs, remote tile or glyph
servers, scripts, fetch/XHR to other hosts. Provider pages (D-035) are opened
by the browser/OS, never fetched by the app.
Every optional call fails silently with a visible status; the app is fully
usable without any of them.

**D-014 (LOCKED) Connectivity model.** First install, first sync and region
pack downloads happen online. Afterwards connectivity is intermittent. The
agent MUST NOT implement VPN or censorship-circumvention logic. Reachability of
Dexie Cloud and the static host from inside mainland China is DEFERRED and not
a requirement; sync failure is always non-fatal and visible (D-040). The
Readiness screen includes a one-tap "Connectivity check" that probes each
allowed host.

**D-015 (LOCKED) App updates are user-controlled.** The service worker never
auto-reloads an open session. A new version is staged; the UI shows "Update
available" and applies it only on tap.

## 3. Map and geography

**D-016 (LOCKED) Canonical coordinates are WGS-84, `[lng, lat]`.**
- Allowed `crs` values: `wgs84`, `gcj02`, `bd09`. Every import (file, paste,
  proposal) must declare `crs` per item or per file; absent `crs` is rejected
  with an error that tells the sender to add it. The import UI shows a preview
  map with a `crs` toggle so the user can see whether pins land correctly.
- Sources inside mainland China (Amap, Apple Maps, Google Maps, Tencent) are
  usually `gcj02`; Baidu is `bd09`; GPS and OSM are `wgs84`. Many Chinese
  hiking apps export `gcj02` or `bd09` tracks, so GPX/KML import also requires
  `crs`.
- Device GPS fixes and pins dropped on the map are not "imports": a fix is
  stored raw with the device's `location_crs` (D-027); a dropped pin is
  `wgs84`.
- All conversions live in one module, `packages/geo/crs.ts`. It uses the
  de-facto standard algorithm and its standard bounding box. Known artifact:
  that box includes Singapore, so conversion shifts Singapore coordinates.
  Therefore CRS fixtures MUST use Nanjing/Hangzhou coordinates; Singapore may
  be used only as a documented negative-control that is expected to shift (D-064).
- `gcj02 → wgs84` is approximate (about 1–2 m); tolerances in tests reflect that.

**D-017 (LOCKED) Navigation by hand-off.** Place and Trail detail views offer
"Open in…" for Amap, Baidu Maps and Apple Maps (and Google Maps as a fallback
link). Links are generated offline from stored WGS-84 coordinates with the
target's expected coordinate system stated explicitly (Amap URI supports
`coordinate=wgs84`; Apple Maps inside China is expected to need `gcj02`, to be
verified by human check HT-NAV-01; others via `crs.ts`). Opening requires the
target app or network. Relative position inside this app never depends on
these links.

**D-018 (LOCKED) Basemap source.** Self-built vector tiles derived from
OpenStreetMap data, packaged as PMTiles, rendered with MapLibre GL JS.
Commercial Chinese tile services (Amap, Baidu, Tencent, Tianditu) and Apple
MapKit JS are not used. Verified reasons: their maps use GCJ-02/BD-09 and so
misalign with GPS; offline use is not offered; MapKit JS needs a paid developer
account and is reported to return 401 from mainland China. Terms-of-service
restrictions on caching were NOT verified and are not a stated reason.
Attribution (OSM, Mapterhorn or AWS terrain) is shown in the app.

**D-019 (LOCKED) Label language.** Basemap labels use the Chinese local name
as primary (`name:zh`, then `name`); English (`name:en`) is a secondary line
where the data has it. Chinese glyphs are drawn with device system fonts via
MapLibre `localIdeographFontFamily` (`"PingFang SC", "Noto Sans CJK SC",
"Noto Sans SC", sans-serif`); no CJK glyph PBFs are shipped. Latin glyph PBFs
are self-hosted. Pinyin is generated on-device from Chinese text (D-038).

**D-020 (LOCKED) Required map content.** Within a region's zoom range the
basemap renders, with Chinese names: streets; road junctions (named by the
"A路与B路" convention where data exists); administrative region names
(province, city, district, subdistrict); metro lines and stations; intercity
and high-speed rail lines and stations. This list is the acceptance basis for
spike S-01 (`fixtures/map-acceptance.json`). Visual richness beyond this is low
priority.

**D-021 (LOCKED) Region packs.**
- `regions.json` (repo root) is the only place geography is configured. Each
  region has an `id`, `name_zh`, one or more WGS-84 `bboxes` with their own
  `minzoom`/`maxzoom` per layer group (basemap, terrain, facilities), and a
  `priority`.
- `scripts/build-region.ts <id>` produces a deterministic pack: basemap
  PMTiles, terrain PMTiles (D-060), facilities index (D-051). The pack
  metadata records source dates and a manifest of chunk checksums.
- Packs are split into checksummed chunks of at most 20 MiB each, served from
  the app's own origin (D-031), downloaded only by explicit user action in the
  Readiness screen with size shown first, progress, resume and checksum
  verification. Updates download beside the old pack and swap atomically; never
  delete-first.
- Evaluation fixtures: `nanjing-eval` (urban Nanjing at high zoom) and
  `corridor-eval` (Nanjing–Hangzhou rail corridor at low zoom plus Hangzhou
  urban). Their bboxes live in `regions.json`.
- Real destinations come from `docs/DESTINATIONS.md` (human input); the
  builder derives region bboxes from it, adding a margin defined in
  REQUIREMENTS.

**D-022 (LOCKED) Tile toolchain, in preference order.** Spike S-01 picks the
FIRST option that passes `fixtures/map-acceptance.json` (at least 95% of listed
features present with correct Chinese names, decided by decoding tiles, not by
screenshots):
  A. Protomaps basemap extracted by bbox with the `pmtiles` CLI.
  B. Planetiler with the OpenMapTiles profile.
  C. Planetiler with a custom profile guaranteeing D-020 content.
The choice and evidence are recorded in `docs/PROGRESS.md`; later tasks depend
on the recorded choice.

**D-029 (LOCKED) Offline storage policy.** Bias to local: everything the
app can store on the device it should (app shell, user data, region packs,
terrain, facilities index, last weather response). The Readiness screen shows
what is stored, free space and `navigator.storage.persist()` status. The
tile-delivery mechanism on the device (single PMTiles file in OPFS/IndexedDB
chunks versus per-tile cache) is OPEN until spike S-04 measures it; all code
goes through the `TileStore` interface (D-050).

## 4. Data and sync

**D-023 (LOCKED) Device is the source of truth.** All UI reads and writes go to
the local database first. The network is never on the critical path of a user
action.

**D-024 (LOCKED) Sync engine: Dexie Cloud.**
- Hosted sync with `dexie-cloud-addon`. Free evaluation plan first; the
  evaluation users lose sync after 30 active days unless promoted to
  production. A reminder is in `HUMAN_TASKS.md` and a visible warning appears
  in Readiness when sync is lapsed or logged out. The app keeps working
  locally in every state.
- One-time passwordless email code per device, entered from Settings. The app
  hides the logout control (logout wipes synced local tables) except inside an
  "advanced / reset device" flow that requires a successful export first.
- Merge is field-level, latest write wins. Code must never replace whole
  objects (`put()` on a synced object is banned; use property-level updates).
- Note bodies are protected by append-only `NoteRevision` rows (D-025).
- Schema changes are additive only (new optional fields/tables). Devices may
  run different app versions for days; older apps must preserve fields they
  do not recognise. No migration code on synced tables.
- Device-only data (device id, pack install state, settings, location
  calibration, dev flags) lives in a separate local database and is never
  synced (D-039).
- Tests never touch the production Dexie database (D-042).

**D-025 (LOCKED) Notes.** Note body is GitHub-Flavoured Markdown (headings,
lists, tables, task lists). Raw HTML is not rendered. Image syntax is not
rendered; links are shown as plain links or link cards. Each save appends an
immutable `NoteRevision`. If two devices edit the same note body offline, the
winning body stays and the other becomes a new note titled "Conflict copy —
<title>" created from the revision history.

**D-026 (LOCKED) No hosted media; photos are shown from provider URLs.** The
app, Dexie, the gateway and the build never capture, upload, store, resize or
sync photos, video or other binary media; there is no HEIC or EXIF pipeline
and no Asset entity. Photos are *displayed*: a Link of kind `photo` or
`video` may carry `preview_url` (`https` only), and the app renders it with an
image element loaded directly from the provider at view time, with
`referrerpolicy="no-referrer"`, `loading="lazy"`. Surfaces: thumbnail strip on
Place/Trail/Area and gallery view. If an image fails or is unavailable the app
shows a placeholder with the saved title, caption and site; tapping it opens
the provider page. Offline behaviour (OPEN default D-065): images already
viewed are kept by the service worker in a device-local, size-capped,
non-synced runtime cache (default cap 150 MiB, least-recently-used eviction,
counted in the storage budget D-029); anything not cached shows the
placeholder. Consequence: Dexie limits and sync concern only text; providers
may remove or block images, so title/caption/site are the durable record.

**D-065 (OPEN, default shown) Offline photos.** Default: opportunistic device
cache as in D-026. Alternatives: (a) online only; (b) explicit "save for
offline" per Place. Switching changes only the service-worker policy, not the
data model.

**D-028 (LOCKED) Chronicle, not version control.** Every create/update/delete
of a user-visible entity appends an immutable `ChronicleEvent` (including
"proposal accepted"). Views: "What's new" since the user's last-seen marker,
and Recap of Visits, notes and trails by day and on the map. No branching,
diff or rollback UI in v1. The word "version" in code means only app release
version and schema version.

**D-035 (LOCKED) Links.** A `Link` is `{url, title, site, kind, snippet?, preview_url?}`
where `kind` is one of `review`, `social`, `booking`, `official`, `map`,
`photo`, `video`, `other`. Links attach to Places, Trails, Areas and Notes.
Title and snippet are text supplied by the user or an agent so they remain
readable offline. The app never fetches or embeds link *pages*. Only `preview_url` images are
rendered (D-026); `preview_url` is `https` only and valid only on kinds
`photo` and `video`. Likely providers: review sites (Dianping), social (Xiaohongshu, X),
booking (Trip.com), maps.

**D-038 (LOCKED) Bilingual text.** Every human-readable name and address of a
Place, Trail and Area is stored as `{zh?: string, en?: string}` with at least
one present. Pinyin is derived on-device, never stored as source of truth.
No machine translation (D-004). Display: Chinese primary, English secondary
(D-055). A full-screen "Show in Chinese" card (large Chinese name and address,
copy buttons) is available from every Place and is not translation.

**D-039 (LOCKED) Single schema source.** All entity shapes, enums and
contract payloads are defined once as Zod schemas in `packages/schema`. TypeScript
types, JSON Schema/OpenAPI for the gateway, and fixtures are generated from
them. No hand-copied shapes.

## 5. Location and situational awareness (the core, D-005 P0)

**D-027 (LOCKED) Location capture.**
- Foreground only. The app records the last-known fix while open and never
  claims background tracking.
- Each fix is stored raw `{lng, lat, accuracy, altitude?, speed?, course?, ts,
  device_id, assumed_crs}`. Each device has a `location_crs` setting
  (default `wgs84`, device-local) used to normalise fixes into WGS-84; raw
  values are kept so data can be re-projected if calibration shows an offset.
- A "Dot looks offset?" action and an arrival calibration check (stand at a
  known landmark, compare, fix) change `location_crs`.
- Wake Lock is requested while the user has "Keep screen on" enabled.
- Breadcrumb recording is opt-in. Visits come from explicit check-in or from
  user-confirmed suggestions (never auto-marked). A Visit may reference a
  Place or an Area.

**D-062 (LOCKED) Context cues.** From the current fix and heading the app
derives, offline: distance and bearing to nearby Places (with a plain clock
position, e.g. "2 o'clock, 240 m"); whether the user is inside an Area or how
far from its edge; progress along a Trail (distance done/remaining, ascent
remaining); nearby Facilities by category; nearest metro/rail station or
entrance; current district and street name from the pack; heading cone and
accuracy ring; and a freshness/accuracy state (fresh, stale, low-accuracy,
no-fix). Numeric thresholds and update rates are defined in REQUIREMENTS under
`REQ-LOC-*`. The map is north-up by default; the bearing arrow and heading cone
are the default visual cues (visual refinement later).

**D-063 (LOCKED) iPad location.** The iPad has no GPS. It shows its own Wi-Fi
estimate with an explicit "approximate" label and accuracy, plus a manual "I am
here" pin. Showing the iPhone's last synced fix as "iPhone · N min ago" is an
optional, off-by-default toggle (P3, requires sync).

**D-064 (LOCKED) Pre-flight location testing.**
- The CRS offset cannot be observed outside mainland China, and the converter's
  bounding box includes Singapore (D-016), so Singapore tests do not verify
  coordinate systems.
- Required instead: (a) CRS reference-vector tests using Nanjing/Hangzhou
  points; (b) deterministic replay tracks placed in Nanjing for the location
  engine; (c) a dev flag that applies a WGS→GCJ shift to replayed fixes to
  simulate an offsetting device and exercise the calibration flow; (d) a
  dev "teleport" mode to place the app anywhere; (e) human field checks in
  Singapore limited to permission flows, accuracy display, compass and
  freshness behaviour.
- The real hardware CRS check is the arrival calibration (D-027).

**D-051 (LOCKED) Facilities layer.** Each region pack includes a compact
read-only `facilities` index from OSM (toilets, drinking water, convenience
stores, pharmacies, ATMs, metro entrances, bus stops, bike rental/share,
parking where tagged), with Chinese and English names where present. Coverage
per category in the evaluation regions is measured in S-01 and recorded.
Facilities are not Places; the user can promote one to a Place. Agents may also
supply facilities as Places with category `facility`.

**D-060 (LOCKED) Terrain and trails.**
- Terrain is a raster-dem pack (Terrarium encoding) per region. Preferred
  source: Mapterhorn (Copernicus GLO-30 base, PMTiles). Fallback: AWS Open
  Data Terrain Tiles. Hillshade is a MapLibre layer; contour lines are
  generated on the device by `maplibre-contour`.
- A `Trail` is a LineString with optional per-vertex elevation, a trailhead,
  and derived stats. Trail sources: OSM paths in the basemap pack (display),
  and GPX/KML imports or agent proposals (`crs` required).
- Elevation shown or used anywhere (profile, ascent, elevation at the user's
  position) is sampled from the terrain pack, not from GPS altitude and not
  from imported GPX elevation, which is stored but marked unverified. Track
  elevation stats use smoothing defined in REQUIREMENTS.
- Elevation profile, total ascent/descent, high/low point and a simple
  difficulty hint are shown per Trail.

**D-061 (LOCKED) Data sources.** The authoritative list of geo data streams,
their sources, licences, offline treatment and verification status is
`docs/DATA_SOURCES.md`. No source outside it may be used without adding a row
there. Weather and air quality come only from Open-Meteo, online, optional,
cached with timestamp; sunrise/sunset and magnetic declination are computed on
the device (WMM2025; model validity must be asserted at runtime).

## 6. Backend, gateway and agents

**D-030 (LOCKED) Components.** (1) static host for the PWA and pack chunks;
(2) Dexie Cloud for sync; (3) the gateway: one Cloudflare Worker with a D1
database. Nothing else. The gateway holds NO Dexie credentials and cannot read
or write user data.

**D-031 (LOCKED) Hosting.** Cloudflare Pages for the PWA and pack chunks and
the Worker for the gateway, on a custom domain bought by the human
(`app.<domain>`, `api.<domain>`). The app's origin must never change after the
first install (installed data and packs are origin-bound); a host change keeps
the same domain. Provisioning steps are in `docs/HUMAN_TASKS.md`. Packs are
accessed through the `PackSource` interface (D-050) so they can move to object
storage without UI changes.

**D-032 (LOCKED) Credentials.** There are no user accounts besides the Dexie
email code. Gateway keys: one `AGENT_KEY` per agent identity (e.g. `muse`,
`grokbot`), revocable individually, which may only read the trip context and
submit proposals (D-034); one `INBOX_KEY` for the PWA to read and acknowledge
the inbox, entered once per device. Secrets are only in
platform secret stores and CI secrets, never in the repo, and never available to
the unattended build agent (D-042).

**D-033 (LOCKED) Proposals.** Agents never create live entities. Everything an
agent sends is a `Proposal` (`kind`: `place`, `trail`, `area`, `note`) stored
in the gateway inbox. The PWA pulls the inbox when online, shows an Inbox with
map preview, and the user accepts (becomes a live entity with `source =
"agent:<name>"`), edits then accepts, or dismisses. The accept/dismiss state is
stored by the gateway so every device agrees, and cannot be altered by agents.
The PWA validates and converts coordinates on accept; the gateway validates
shape synchronously and returns structured errors.

**D-034 (LOCKED) Agent interface: export-only.**
- Agents READ only: `GET /v1/context` (a static trip context generated from
  `docs/DESTINATIONS.md` and preferences: regions, interests, constraints, the
  entity contract, and an "avoid/already have" list the user may publish),
  `/llms.txt`, and `/openapi.json`. They never read Places, Notes, Visits,
  breadcrumbs or live location.
- Agents WRITE only: `POST /v1/proposals` (batch allowed), with an
  `Idempotency-Key`, `contract_version`, bilingual names, `crs`, provenance
  (`source_urls`), and optional Links. No update or delete.
- The app de-duplicates against existing data on arrival (name + distance) and
  flags suspected duplicates in the Inbox.
- Rate limits and size caps apply; the contract is versioned; an MCP wrapper is
  a post-v1 backlog item and must not block v1.
- Until the gateway ships, GeoJSON/JSON file or paste import (D-016) is the
  supported path and uses the same Proposal schema.

## 7. Quality bar and process

**D-040 (LOCKED) Reliability.** Every user action survives app kill, reload,
airplane mode, low storage and double-taps; there are no data-loss paths;
every failure shows a visible, non-blocking state; no demo shortcuts or
hard-coded data in production paths.

**D-041 (LOCKED) Definition of Done.** Defined once, in `AGENTS.md`.

**D-042 (LOCKED) Human-in-the-loop and secrets.** The build agent does
everything doable in its sandbox with dev credentials. Anything needing a real
iPhone/iPad/Android, a payment method, or a human identity step is in
`docs/HUMAN_TASKS.md` and is never attempted or faked. The build agent never
holds production Dexie, gateway or backup credentials; tests refuse to run if
an environment points at a production origin.

**D-043 (LOCKED) Test policy.** Test what can hurt, not everything.
- Every requirement has at least one verification: unit or property test,
  integration test, e2e test, oracle check, or named human check. Every test
  names the `REQ-*` it verifies; a test without a requirement is deleted.
- Pyramid: pure-logic unit/property tests for geo, CRS, heading, freshness,
  visit suggestion, elevation stats, proposal validation, dedupe, Chronicle
  derivation and note revisions; integration tests for local stores and the
  gateway (Worker locally with a test D1); at most about 12 end-to-end flows in
  Playwright (Chromium + WebKit); oracle checks for map packs and terrain run at
  pack build, not on every commit; human checks in batches.
- No coverage percentage target, no UI snapshot tests, no screenshot tests of
  Chinese map labels (the sandbox lacks Chinese fonts); map content is verified
  by decoding tiles against `fixtures/map-acceptance.json`.
- Tests that need ground truth use fixtures authored independently of the code
  under test (`docs/PREBUILD_ASSETS.md`).

**D-044 (LOCKED) Pre-flight gate.** A go/no-go checklist (defined in
`docs/BACKLOG.md`, milestone GATE) must be fully passed by the human before
the trip: offline drill on every device, location and compass permissions,
calibration rehearsal, packs verified, sync verified or consciously waived,
backup verified.

**D-045 (LOCKED) Backups.** A scheduled export of the Dexie database runs from
CI (credentials held only there, not by agents or the build agent). The PWA also
offers a manual export (JSON + GeoJSON + GPX) that doubles as the offline
device-to-device transfer path (AirDrop/Files).

**D-050 (LOCKED) Ports.** UI code depends only on these interfaces:
`LocationPort`, `HeadingPort`, `TileStore`, `PackSource`, `BackendPort`
(sync and gateway). Each has a real implementation and a fake used in tests.

## 8. Milestones and scope

**D-090 (LOCKED) Milestone IDs** (defined here once; BACKLOG expands them):
- M0 Foundation: scaffold, schema package, CI, spec-lint, PWA shell, update flow, deploy.
- M1 Map and packs: S-01, S-03 (terrain), S-04 (tile delivery), region build, offline render.
- M2 Location engine: ports, dot, accuracy, heading, declination, context cues, replay harness.
- M3 Places and import: Places, Links, import with `crs` preview, deep links.
- M4 Readiness and offline hardening: pack download, persist, manual export/import, offline e2e.
- M5 Trails and elevation: Trails, GPX/KML import, elevation profile, Areas (import and circle).
- M6 Notes and Chronicle: notes, revisions, Visits/check-in, "What's new".
- M7 Sync: Dexie Cloud, one-time login, sync status, scheduled backup.
- M8 Gateway and agents: gateway Worker, Inbox, trip context, agent fixtures.
- M9 Recap and polish: Recap, breadcrumbs, visual refinement.
- GATE: pre-flight go/no-go.

## 9. Open items (the agent proceeds with the default)

| ID | Question | Default |
|----|----------|---------|
| D-052 | Seed content | App ships empty. Evaluation data only under `fixtures/`, loaded by tests or an explicit dev command |
| D-053 | "What's new" seen marker | Per device (device-local) |
| D-054 | Breadcrumbs and sync | Opt-in; synced downsampled to at most one point per 30 s; kept for the trip |
| D-055 | List display language | Chinese primary, English secondary; per-device toggle deferred |
| D-056 | Must-fly scope | CONFIRMED by human: must-fly = map and packs, location engine, Places and import, Readiness, trails and elevation (M0–M5). Sync, gateway and agents are not must-fly; file export/import is a small fallback and backup. Target = through M8; M9 stretch |
| D-057 | Pack size budget | Soft cap 600 MB per device across packs; Readiness shows usage |
| D-058 | Map styles | One light style plus one high-contrast style; no dark mode in v1 |
| D-065 | Offline photos | Opportunistic device cache, 150 MiB cap, not synced; alternatives: online only, or explicit "save for offline" (see D-026) |
| D-059 | Place schedule | Optional `starts_at`/`ends_at` on Place with a "Today" list; no separate Event entity |
