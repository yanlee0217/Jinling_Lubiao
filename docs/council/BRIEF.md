# COUNCIL BRIEF — Nanjing Travelogue

Date: 2026-12-06. This brief is the shared fact base for all council members.
It records what the user said, what has been decided, what was researched
(with confidence), and what is still unknown. Do not treat anything marked
UNVERIFIED as fact.

## 1. What we are producing (important framing)

We are NOT building the app now. We are producing the specification pack
(requirements, architecture, data model, API, test plan, backlog, agent
operating manual) that an AUTONOMOUS CODING AGENT will later use to build,
test and deploy the app in a loop. The user's top concern for the pack:
"avoid contradictions because that absolutely kills agentic development."
The user also dislikes shotgun decisions; he wants options and trade-offs,
and wants things needing his discussion surfaced early.

## 2. The user and the trip

- User: "M28" (28-year-old male), travelling from Singapore to Nanjing, China.
- Trip items: a friend's wedding, cycling, hiking, food, gift buying, a
  high-speed-rail (HSR) ride to Hangzhou. Trip dates are NOT important.
- Devices (all his own, no login desired): iPhone (cellular), iPad (Wi-Fi only,
  therefore likely NO GPS chip — UNVERIFIED general knowledge), Android phone
  (make unknown). iOS = Safari "Add to Home Screen" PWA; Android = installed
  Chrome PWA.
- Connectivity: he will roam on a Singapore SIM; assume traffic exits outside
  the Great Firewall. One-time setup (installing the PWA, first sync,
  downloading map packs) happens while online BEFORE/at start of trip.
  Afterwards connectivity is intermittent. He wants offline AND online
  hand-off both considered (e.g., open in Amap/Apple Maps for navigation).
- Security: "not concerned... nothing important is stored", but wants
  managed services so the endpoint is not trivially attacked.
- Cost: not an issue (free or almost-free tiers are fine).

## 3. User's original requirements (verbatim intent)

Project name: Nanjing Travelogue.
"an app that lives on multiple travel devices (all me, so no login required)
that acts as a tour guide + guide book + notion travel log/diary all in one.
The main focus / pane will be a map view." PWA preferred ("bypasses any of our
complex development environment"). One-off app, free-trial services OK, but
"robust enough to survive all the various button clicks I do (medium TRL level,
definitely not a demo that lives for 15 mins)".
Requirements:
- Works on mobile; works on iPad.
- Has cache so we do not depend on internet (intermittent connection assumed).
- Shall store: ROI, pins, current location, notes (text, tables, images);
  shall enable other agents to access it (e.g., an agent helps build 5
  recommended hiking spots).
- Version control matters only as: letting the user know how the travelogue
  has expanded in the days leading up, and reflect on what/where he visited.
- Map need not be detailed, but MUST have Chinese street names, intersections,
  region names, metro and HSR lines. "Do not assume Google Maps/OSM is king.
  This is China."
- "Any other weird caveats that make development in China complex."

## 4. Clarifications the user gave afterwards

- Map is a REGION-AGNOSTIC capability; Nanjing is only an "eval" fixture.
- Store BOTH Chinese and English names/addresses (usability to be discussed
  later).
- Real turn-by-turn navigation is done in Apple Maps / Amap. The app must make
  RELATIVE position correct (user location vs pinned locations).
- Cross-app coordinate compatibility is a future limitation, not a v1 focus.
  Focus on IMPORT of pins so relative navigation is correct.
- LOCATION IS THE MOST IMPORTANT ASPECT: accurate user location and the
  ability to understand context cues: regions of interest, pins nearby,
  facilities nearby, distance, device heading and orientation, etc.
- Sync: optimise for (1) ease (avoid self-built sync code), (2) easy
  integration with self-running agents like Muse (Meta) and Grok Bot
  (SpaceXAI). Both run on persistent cloud computers, support background work,
  skills, browser use, approvals; Grok Bot supports connectors/MCP and can also
  operate websites that have no API. Raw ChatGPT is NOT the assumed agent.
- Agent access is "not important right now, as this runs separately"; the
  need is a gateway/API between user <-> PWA <-> agent. Paste-import is an
  initial option only; an API layer is eventually needed.
- DEXIE CLOUD approved as the sync service.
- Per-tile caching vs single PMTiles file: DEFERRED until implementation
  testing, but bias the PWA to store as much as possible locally.
- Wants pre-flight unit/smoke tests before flying to China.

## 5. Decisions currently on file (docs/DECISIONS.md v1 + changes agreed since)

Read docs/DECISIONS.md and docs/GLOSSARY.md. NOTE these v1 items are
SUPERSEDED or CHANGED by the agreed direction and will be rewritten:
- D-031 (Cloudflare Workers/D1/R2 backend), D-024 (hand-built sync),
  D-032 (3 bearer tokens), D-034 (OpenAPI REST) -> replaced by Dexie Cloud
  (hosted sync + built-in REST API for server-side clients; agents write to a
  `proposals` table; the PWA validates/converts coordinates when the user
  accepts a proposal; keep a thin BackendPort interface as an escape hatch;
  static PWA host still TBD).
- D-018's rationale "terms restrictions on caching tiles" is UNVERIFIED.
- D-015, D-016 (WGS-84 canonical; imports must declare crs; reject undeclared),
  D-018/D-019/D-022 (self-built OSM-derived vector tiles, PMTiles, MapLibre,
  localIdeographFontFamily for CJK), D-027 (foreground-only location),
  D-028 (Chronicle = change log + "What's new" + Recap, not version control),
  D-033 (Proposals inbox) remain intended.

## 6. Research findings and confidence

VERIFIED from sources:
- GCJ-02 offsets WGS-84 by ~100-700 m; OSM is not offset; Amap/Apple/Google
  maps inside China use GCJ-02; Baidu uses BD-09.
- Apple DTS: Core Location coordinates are WGS-84; MapKit uses GCJ-02 in China.
- iOS: installed home-screen PWAs are exempt from the 7-day script-storage
  eviction; since iOS 17 an origin may use ~60% of disk.
- PMTiles is read via HTTP range requests; Cache API cannot pause/resume,
  report progress or properly serve range requests.
- MapLibre `localIdeographFontFamily` generates CJK glyphs from device fonts.
- Protomaps basemap carries railway (incl. highspeed key) and station POIs and
  name:xx translations, but trades completeness for size; it likely LACKS
  metro line names and intersection labels (UNVERIFIED).
- MapKit JS reports 401 for requests from mainland China; needs Apple
  Developer account; no evidence of offline use.
- iOS compass in web: needs DeviceOrientationEvent.requestPermission() from a
  user gesture, then webkitCompassHeading; absolute orientation is magnetic
  north (declination correction needed). Whether webkitCompassHeading is
  magnetic or true: UNVERIFIED.
- iOS geolocation permission behaviour in standalone PWAs is inconsistent
  (re-prompts reported); Permissions API unreliable on iOS.
- Dexie Cloud: free = 3 prod users/100 MB; production $0.12/user/mo; REST API
  with server-side client credentials; export endpoint limited to 25/10 min;
  passwordless email-OTP login on first visit per device; blobs supported;
  whitelisted app origins required. InstantDB announced sunsetting; Supabase
  free projects pause after a week of low activity.

UNVERIFIED / OPEN:
- Android in China: browser location in WGS-84 or GCJ-02?
- GCJ-02 only applies inside China (a device in Singapore cannot reveal an
  offset) — believed true from the open-source conversion algorithm.
- Dexie Cloud: conflict-merge semantics, per-table token scoping, reachability
  from inside China, behaviour of blob sync on iOS PWAs.
- OSM coverage in Nanjing/Hangzhou for metro lines, HSR, intersections,
  facilities (toilets, convenience stores, pharmacies, ATMs).
- Real size of a Nanjing + Hangzhou region pack; iOS OPFS behaviour.
- Whether Muse / Grok Bot can reach and use Dexie Cloud REST, and their
  actual integration surfaces.

## 7. Planned spec pack (target files)

AGENTS.md (build-loop operating manual), docs/DECISIONS.md, docs/GLOSSARY.md,
docs/REQUIREMENTS.md (REQ-IDs, testable), docs/ARCHITECTURE.md,
docs/DATA_MODEL.md, docs/AGENT_API.md, docs/CHINA_AND_PLATFORM_CAVEATS.md,
docs/TEST_PLAN.md, docs/BACKLOG.md, docs/PROGRESS.md, docs/HUMAN_TASKS.md,
regions.json, fixtures/. Stack (locked): TypeScript, React, Vite,
vite-plugin-pwa, Dexie, MapLibre GL JS + pmtiles, Vitest, Playwright
(WebKit+Chromium), pnpm. Autonomous builder: a coding agent in a sandbox with
CLIs; no real iOS/Android device; human performs device checks.

## 8. Your job as a council member

Find (a) requirements that are UNDER-STATED or MISSING and would otherwise be
invented silently by the builder agent, and (b) aspects that are
UNDER-SPECIFIED and need DISCUSSION WITH THE USER before the pack is written.
Also flag contradictions or weak assumptions in this brief / DECISIONS.md.
Be concrete and specific to THIS app and THIS trip; skip generic advice.
