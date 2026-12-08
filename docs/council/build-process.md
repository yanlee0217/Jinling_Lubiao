# Council report — Build process and spec quality

Lens: can an autonomous coding agent build, test and deploy Nanjing Travelogue
from the planned spec pack without contradictions or guessing?
Date: 2026-12-06. Inputs: docs/council/BRIEF.md, docs/DECISIONS.md (v1),
docs/GLOSSARY.md.

---

## 1. TOP FINDINGS

### BLOCKER

**B-1. DECISIONS.md v1 still encodes the superseded backend in LOCKED entries.**
D-024, D-030, D-032, D-034 are LOCKED and describe a hand-built Cloudflare
Worker/D1/R2 backend, HLC clocks, 3 bearer tokens and `/openapi.json`. Under
the precedence rule ("DECISIONS.md wins; agent must fix other docs"), a builder
reading the pack today would "fix" a Dexie-Cloud ARCHITECTURE.md back to
Workers. Section 3 lists all 14 conflicts.
*Proposed requirement:* "Before handover, DECISIONS.md v2 is written; every
superseded ID is kept as a stub `D-0NN (SUPERSEDED by D-0MM)` and never
reused; `spec-lint` fails if any doc other than DECISIONS.md cites a
SUPERSEDED ID."

**B-2. Dexie Cloud implies a login, which contradicts D-001 ("no accounts, no
login screen").** Dexie Cloud identifies users by email OTP on each device.
The builder will either build a login screen (which breaks D-001) or skip sync
(which breaks the brief).
*Proposed requirement:* "The app is fully usable with no login. Sync is turned
on once per device from Settings → Sync with Dexie Cloud email OTP. Before
login, data is local only. A logged-out or expired session never blocks or
hides local data." The pack must also say what happens to data created before
the first login on a device (merge into the account or not; UNVERIFIED, see §4).

**B-3. The Dexie Cloud user seat type is a silent mid-trip failure.** According
to the Dexie Cloud pricing page, evaluation users get 30 *active* days, then
"can keep using the app offline but can't sync". Unless the human's email is
moved to a production seat, sync can stop in the middle of the trip without
any error the agent could see.
*Proposed requirement:* "HUMAN_TASKS HT-DXC-03: in the Dexie Cloud manager,
make the owner's email a production user on the prod database. The Readiness
screen shows sync status 'last successful sync < 24 h' as a gating item."

**B-4. Region packs have no hosting home, and D-013 says "own origin only".**
D-021 sends packs to "object storage (D-031)", but D-031 is superseded.
Cloudflare Pages caps a single file at 25 MiB (verified), so a Nanjing pack
cannot be served from Pages as one file. R2 or Dexie Cloud blobs are a
different origin, which violates D-013. The Dexie Cloud free tier (75 MB blob
storage) cannot hold packs.
*Proposed requirement:* "Region packs are published as content-addressed
chunks of at most 20 MiB under `/packs/<id>/<build>/` on the PWA's own origin,
with a `manifest.json` (total bytes, per-chunk SHA-256, whole-file SHA-256,
OSM source date, tool versions). The client downloads chunk by chunk (resume
= skip verified chunks) and reassembles into OPFS or IndexedDB." This also
satisfies D-021's progress, resume and checksum requirements without
range-request tricks.

**B-5. S-01 (map spike) has no objective pass/fail.** D-022 points to
"TEST_PLAN § Map acceptance", which does not exist. Without it, the agent
will judge success from its own screenshot, in which Chinese text renders as
tofu because the sandbox has no CJK fonts.
*Proposed requirement:* "`fixtures/map-acceptance.json` lists at least 40
expected features (layer kind, `name:zh`, WGS-84 point, zoom, 150 m
tolerance) for `nanjing-eval` and `corridor-eval`. Examples: 新街口 junction,
中山路, 玄武区/秦淮区/鼓楼区, at least 6 metro lines by name, 南京南站, 南京站,
杭州东站, the 京沪/宁杭 HSR lines. A script decodes the built PMTiles (no
rendering) and reports per-feature pass/fail. A toolchain option passes S-01
when at least 95% of features pass and every category has at least 1 pass.
The result table is committed to PROGRESS.md." Rendered screenshots are a
separate human check (HT-MAP-01).

### HIGH

**H-1. The precedence list is incomplete.** AGENTS.md (which owns the DoD per
D-041), CHINA_AND_PLATFORM_CAVEATS.md, HUMAN_TASKS.md, PROGRESS.md,
regions.json, fixtures/ and machine schemas are not ranked.
*Proposed requirement:* "Precedence: DECISIONS > GLOSSARY > REQUIREMENTS >
`schema/` (machine schemas) > ARCHITECTURE = DATA_MODEL = AGENT_API = CAVEATS >
AGENTS.md (process only, cannot override product docs) > TEST_PLAN = BACKLOG >
PROGRESS/HUMAN_TASKS (logs, never normative) > code."

**H-2. The agent is allowed to edit the specs it is judged against.** The
current rule ("fix the other document in the same commit") lets the agent
edit REQUIREMENTS acceptance criteria to match its code.
*Proposed requirement:* "DECISIONS.md, GLOSSARY.md, REQUIREMENTS.md and
`fixtures/map-acceptance.json` are human-owned. `spec.lock` stores their
SHA-256 and CI fails on mismatch. The agent proposes changes only by appending
to HUMAN_TASKS § Decision challenges. The agent may edit lower-ranked docs
only to align them with higher ones."

**H-3. A single source of truth for the data shape is missing.** DATA_MODEL.md
prose, the Dexie schema string, the Dexie Cloud server schema, the proposal
validator and AGENT_API.md examples will drift.
*Proposed requirement:* "Entity shapes are defined once in `packages/schema`
(Zod). Derived from it: TS types, the Dexie store string, JSON Schema files
in `schema/*.json` that agents can consume, and the field tables in
DATA_MODEL.md (generated between markers). CI fails if the generated
artifacts are stale."

**H-4. There is no machine-checkable traceability.**
*Proposed requirement:* "`pnpm spec-lint` fails when: a REQ-ID has no test
tagged `@REQ-xxx` and no `MANUAL: HT-xxx` marker; a test cites an unknown
REQ; a doc cites an unknown or superseded D-ID; a GLOSSARY-banned synonym
(`POI`, `marker`, `waypoint`, `ROI`) appears in `src/` identifiers; a `.skip`
or `.only` or `test.fixme` exists without an `HT-`/`T-` reference; or a
BACKLOG task lacks REQ refs. It runs in CI and in the agent's DoD."

**H-5. The build loop has no stop, retry or anti-loop rules.** AGENTS.md is
planned but has no content. Proposed text (requirement level):
- One task = one BACKLOG item `T-NNN` with REQ refs, about 400 changed LOC
  max excluding generated files, completable in one session. Larger items are
  split before work starts.
- The state file is `docs/PROGRESS.md`, which holds the current task, attempt
  count, last green commit SHA, and blockers. It is updated at the start and
  end of every task.
- Attempt limit: 3 attempts per task. The same failing test signature twice
  in a row means the agent must change approach, not tweak again. After the
  3rd failure: revert to the last green SHA, mark the task `BLOCKED` with
  evidence, and pick the next unblocked task. Five BLOCKED tasks in a row,
  or any BLOCKER-class finding, means stop the loop and notify the human.
- Never weaken tests, thresholds, lint rules, `tsconfig` strictness or
  acceptance fixtures to get green.
- Commits: conventional commits `T-NNN: …`, one task per commit or PR, `main`
  always green (typecheck, lint, spec-lint, unit, e2e), and a tag per
  milestone `m<N>-green`.
- Deploy only from a green tag. Rollback = redeploy the previous tag (not a
  dashboard click), so the agent can do it.

**H-6. Schema and ID strategy must be Dexie-Cloud-compatible from the first
commit, even if sync ships later.** Retrofitting `dexie-cloud-addon` means
changing primary keys (no auto-increment, globally unique string IDs, a
`realmId`/`owner` column). Doing that after data exists is a migration risk
on devices already in China.
*Proposed requirement:* "From T-001 the Dexie schema is declared as the
Dexie Cloud schema (string IDs, no `++id`). `SCHEMA_VERSION` bumps require a
migration test that upgrades a fixture DB from every previous released
version."

**H-7. A schema migration on devices already in the field is unspecified.**
D-015 stages updates, but nothing says a new version must open an old DB
without data loss, or that the update path is tested.
*Proposed requirement:* "Every release has an e2e test that installs build N−1,
writes fixture data, activates build N through the 'Update available' tap,
and asserts that all data and downloaded packs are intact."

**H-8. Agent tokens cannot be scoped to `proposals` (verified).** Dexie
Cloud REST scopes are `ACCESS_DB`, `IMPERSONATE`, `MANAGE_DB`, `GLOBAL_READ`,
`GLOBAL_WRITE`, `DELETE_DB`. `GLOBAL_WRITE` writes any table, and
`IMPERSONATE` can act as the owner. Handing Muse or Grok client credentials
therefore gives full write access. This breaks D-032's AGENT_TOKEN guarantee
and D-033's "agents only create Proposals".
*Proposed requirement:* "External agents never receive Dexie Cloud client
credentials. Option (default): agents receive a short-lived `/my` token for a
dedicated agent identity that is a member of a shared realm whose role
permits only `add` on `proposals`. Minting that token is a HUMAN_TASK, and
the token is re-minted by the human. The PWA treats every proposal as
untrusted input (schema-validated, `crs` required)." Whether realm roles can
restrict per-table add-only must be proven in a spike (S-02) before
AGENT_API.md is written. If it cannot, the user must accept the risk (§2 Q5).

**H-9. Secrets handling in an unattended loop is unspecified.**
*Proposed requirement:* "Two Dexie Cloud databases: `dev` (the agent holds
`dexie-cloud.key` with all scopes, used for e2e) and `prod` (credentials are
held only by the human). The agent never sees prod credentials. The agent
gets a Cloudflare API token scoped to Pages: Edit on one project only. All
secrets live in env vars or files listed in `.gitignore`. A pre-commit and CI
secret scan (gitleaks) blocks commits. The prod DB URL is non-secret config
in `.env.production`. Whitelisting the prod origin (`npx dexie-cloud
whitelist`) is a human task."

**H-10. The test environment cannot see Chinese labels, and Lighthouse PWA
checks no longer exist.** Headless Linux browsers have no PingFang. The
Lighthouse PWA category has been deprecated, so "Lighthouse PWA check"
cannot be a gate.
*Proposed requirement:* "The CI image installs `fonts-noto-cjk`. Rendered-map
e2e runs in Chromium with SwiftShader WebGL and uses
`map.queryRenderedFeatures` to assert that the expected `name:zh` labels are
placed at zoom levels from `map-acceptance.json`. Pixel diffs are not a gate.
Installability is checked by a manifest/icon/SW validation script plus a
human check on devices."

**H-11. Offline e2e must be real, not emulated.** Playwright service-worker
network events and routing are Chromium-only (verified). WebKit e2e therefore
cannot prove SW behaviour.
*Proposed requirement:* "The offline acceptance test builds production, serves
it with `vite preview`, loads the app until `navigator.serviceWorker.controller`
is set, downloads `nanjing-eval`, then **stops the server process** and
reloads. The map, Places, Notes and Readiness must all work. It runs in
Chromium, and in WebKit as a best-effort non-gating run."

**H-12. Location and heading need a sensor port to be testable.**
*Proposed requirement:* "All geolocation and orientation access goes through
`LocationPort` and `HeadingPort`, with real providers plus a scripted fake
that replays `fixtures/tracks/*.json` (including accuracy jumps from 5 m to
1500 m, null heading, and permission denied). Unit tests cover
distance/bearing to Places, ±1% against reference values. iOS
`requestPermission()`-from-gesture and the declination correction are
covered by unit tests on the fake, plus HT-LOC-*."

### MEDIUM

**M-1. Dexie Cloud free-tier blob budget versus photos.** The pricing page
lists 75 MB of blob storage and 1,000 blob writes per month on the free tier
(the page is internally inconsistent; UNVERIFIED which figure applies).
At 1600 px JPEG q0.8 (about 300–600 KB), that is roughly 150–250 photos.
*Proposed requirement:* "The Readiness/Settings screen shows synced blob
usage against the plan limit. Exceeding it never blocks local photo capture.
Unsynced assets are flagged." A plan decision is needed (§2 Q4).

**M-2. Proposals without `crs` contradict D-016.** D-016 rejects undeclared
`crs` at import. With Dexie Cloud REST there is no server to reject them, so
they land in the table.
*Proposed requirement:* "A Proposal lacking a valid `crs` is shown in the
inbox as 'Invalid — missing crs' and cannot be accepted until the user picks a
`crs`. It is never auto-converted."

**M-3. The pack build must be reproducible.** "Deterministic given extract
date" is untestable as worded. Protomaps daily builds rotate (UNVERIFIED how
long each build is retained), and Planetiler output order can vary.
*Proposed requirement:* "Pack builds pin tool versions and source file
SHA-256 in `packs.lock.json`. The source extract is archived (R2 or a GitHub
Release) on first build. Determinism is defined as an identical feature
manifest (per layer/zoom counts plus `map-acceptance` results) on rebuild,
not byte-identical output."

**M-4. OSM attribution is missing.** ODbL and Protomaps require visible
attribution. Neither D-018 nor D-019 mentions it.
*Proposed requirement:* "The map shows '© OpenStreetMap contributors' (plus
the tile-schema credit) offline, at all times."

**M-5. `navigator.storage.persist()` and quota visibility.** iOS exemption
from eviction applies to installed PWAs only. Chrome on Android needs
`persist()`.
*Proposed requirement:* "Readiness calls `persist()` and displays its result,
`estimate()` usage/quota, and whether the app is running in standalone
display mode. If not standalone, it shows the iOS 'Add to Home Screen'
instructions."

**M-6. The repo layout is implied but undefined.** D-016 names
`packages/geo/crs.ts` and D-031 names `packages/sync/BackendPort.ts`, which
implies a pnpm workspace that no doc defines. The builder will invent one.
*Proposed requirement:* "ARCHITECTURE.md defines the workspace tree
(`apps/web`, `packages/{schema,geo,sync,packs}`, `scripts/`) and the import
rules, enforced by eslint `no-restricted-imports` (e.g., only `packages/geo`
may contain conversion math)."

**M-7. Origin permanence is not recorded.** For an installed PWA, the origin
owns IndexedDB, OPFS packs, the Home Screen install, and the Dexie Cloud
whitelist. Changing the host or domain after packs are downloaded in China
means re-downloading the packs, possibly through the GFW.
*Proposed requirement:* "The production origin is fixed before HT-DEV-01
(first device install) and never changes for the life of the trip."

### LOW

**L-1.** The GLOSSARY "Agent (external)" row says "ChatGPT … uses
AGENT_TOKEN/READ_TOKEN". It should be rewritten for Muse and Grok Bot with
the Dexie Cloud identity.

**L-2.** D-012 says "Backend language: TypeScript". There is no backend now;
only build scripts remain. Remove it, or restate it as "scripts language".

**L-3.** D-040 "survives low storage warnings" is not testable in the sandbox.
Re-scope it as a fake-quota unit test (QuotaExceededError on write → visible
error, no partial writes) plus a human check.

**L-4.** Add a `/version.json` and a visible build SHA in Settings so the
human can confirm which build each device runs before the go/no-go.

---

### Proposed MVP slice and milestone order

The principle: everything needed to be useful offline in China ships before
sync and agents. Sync and Proposals are additive and can fail without harm.

| M | Content | Exit gate |
|---|---------|-----------|
| M0 | Workspace scaffold, CI (typecheck, lint, spec-lint, unit, e2e), Zod schema package, Dexie-Cloud-compatible local DB (sync off), PWA shell + "Update available" flow, deploy to prod origin, `/version.json` | Human installs on iPhone, iPad and Android (HT-DEV-01) and confirms standalone mode plus an update-tap cycle |
| M1 | S-01 map spike: pick toolchain via `map-acceptance.json`; `regions.json`; chunked pack build and publish; offline render with `localIdeographFontFamily`; OSM attribution | ≥95% acceptance; human screenshot review on iPhone (HT-MAP-01) |
| M2 | Location: LocationPort/HeadingPort, blue dot + accuracy, heading with iOS permission gesture, declination, distance and bearing to Places, "nearby" list | Fake-track tests green; HT-LOC-01..04 on devices |
| M3 | Places CRUD, categories/status, import (GeoJSON/CSV/paste) with mandatory `crs`, `crs.ts`, deep links | Conversion tests against reference points; HT-NAV-01 (open in Amap/Apple Maps lands within 30 m) |
| M4 | Readiness screen, pack download (resume, checksum, size), `persist()`, true offline e2e | **Fly-safe MVP**: the app is useful even if every later milestone fails |
| M5 | Notes (GFM, tables), Assets (resize, HEIC, EXIF strip), Visits/check-in | Data-survival e2e (kill, reload, double-tap) |
| M6 | Dexie Cloud sync, one-time OTP per device, sync status in Readiness | HT-DXC-01..04 on three devices |
| M7 | S-02 realm/permission spike, then Proposals inbox and agent REST docs | An agent fixture posts 5 hiking Places; the user accepts them; the Chronicle records it |
| M8 | Chronicle "What's new", Recap, Areas (import-first), breadcrumbs | — |
| GATE | Go/no-go checklist (below) | All items pass |

**Go/no-go checklist** (human, at least 72 h before departure, on the final
tagged build):
1. All three devices show the same build SHA, in standalone mode.
2. Packs are downloaded and checksum-verified on each device.
3. In airplane mode, cold start after force-quit shows the map with Chinese
   labels for 新街口, 南京南站, and metro line names.
4. Location dot plus heading arrow work on the iPhone in airplane mode.
   On the iPad, the expected degraded state is shown.
5. A Place imported with GCJ-02 coordinates from Amap lands on the right
   spot. "Open in Amap" round-trips within 30 m.
6. A note with a photo written offline on the iPhone appears on the iPad
   after both reconnect.
7. Sync status is <24 h on all devices, and the owner is a **production**
   seat on Dexie Cloud.
8. An agent proposal arrives and is accepted.
9. An export (GeoJSON plus Markdown zip) is downloaded to Files as a
   backup.
10. The rollback tag is recorded.

---

## 2. QUESTIONS FOR THE USER

**Q1. Is a one-time email login per device acceptable?** (resolves B-2)
- (a) Yes: the app works with no login, and you enter an email OTP once per
  device in Settings to turn on sync.
- (b) No login ever: drop live sync and use manual export/import files
  between devices.
- (c) Login wall on first launch.

*Default: (a).* If wrong: if you actually wanted zero identity steps, the
human tasks grow by 3 OTP logins. If you will not have email access on a
device (for example, Gmail blocked on hotel Wi-Fi), re-login mid-trip fails,
so the OTP inbox must be reachable over roaming.

**Q2. What is the must-fly scope if time runs short?**
- (a) Fly-safe MVP = M0–M4: map, location, Places, import, Readiness.
- (b) M0–M6: adds notes, photos and sync.
- (c) Everything through M8.

*Default: (b) as the target, with (a) as the hard floor.* If wrong: the
agent spends its effort on the Chronicle or Areas while sync is unproven, or
it freezes too early.

**Q3. Should you buy a custom domain for the PWA?**
- (a) Free `*.pages.dev`.
- (b) A cheap custom domain on Cloudflare (about USD 10/yr) pointed at Pages.
- (c) GitHub Pages `*.github.io`.

*Default: (b).* The origin is permanent for installed data and packs (M-7);
a custom domain lets you change hosts without changing origin. Reachability
of `pages.dev` and `github.io` from inside China is UNVERIFIED. If wrong:
a forced host move mid-trip wipes local packs and the install.

**Q4. Dexie Cloud plan for photos.**
- (a) Stay on free and sync at most about 150–250 photos (UNVERIFIED limit).
- (b) Pay for the production tier (cost "not an issue").
- (c) Sync photos only on demand and keep originals local.

*Default: (b).* If wrong: photos silently stop syncing mid-trip.

**Q5. If Dexie Cloud cannot restrict agents to "add proposal only", what do
you accept?**
- (a) Agents get full write and you accept the risk (low-value data).
- (b) Agents get read-only access plus paste-import only.
- (c) A tiny Cloudflare Worker gateway that holds the credentials and
  exposes only `POST /proposals`.

*Default: (c) only if S-02 fails; otherwise use the realm role.* If wrong:
an agent bug overwrites live Places with no server-side guard.

**Q6. Do agent proposals need to work during the trip, or only before it?**
- (a) Before the trip only.
- (b) During the trip too, which requires Dexie Cloud reachability while
  roaming, and the iPad on hotel Wi-Fi may fail.

*Default: (b), best effort, with a non-blocking status.* If wrong: D-031's
"reachability from China not required" hides a real dependency.

**Q7. How should Areas be created in v1?**
- (a) Import only (GeoJSON or agent proposals).
- (b) Draw polygons on touch.
- (c) A circle around a point.

*Default: (a) + (c).* If wrong: polygon drawing on touch is a large,
bug-prone UI task that could absorb the loop.

**Q8. How much human time is available for device checks, and when?**
Options: weekly batches, or ad hoc. *Default:* batches at M0, M2, M4, M6 and
GATE (about 30–60 min each). If wrong: the loop runs far ahead on unverified
iOS assumptions, for example a permission flow that only fails on a real
device.

---

## 3. CONTRADICTIONS / WEAK ASSUMPTIONS

### DECISIONS.md v1 versus the agreed direction (Dexie Cloud)

1. **D-001** ("no accounts, no login screen") vs. the Dexie Cloud
   per-device email OTP.
2. **D-024** (ULID plus HLC `updated_at`, `device_id`, per-entity LWW,
   "Conflict copy" notes, no hard delete). Dexie Cloud owns ordering and
   merge, so the HLC is redundant. The conflict-copy rule cannot be
   implemented without self-built sync logic, and Dexie Cloud merge
   semantics are UNVERIFIED. "Nothing is ever hard deleted on the server"
   is not guaranteed by Dexie Cloud deletes. It must become soft-delete via
   `deleted_at` in our own schema.
3. **D-026** "uploaded to object storage on sync" vs. Dexie Cloud blobs,
   plus the free-tier blob limits.
4. **D-021** "packs uploaded to object storage (D-031)". D-031 is
   superseded, and the Pages limit is 25 MiB per file.
5. **D-030** backend responsibilities (4 items) are now split across the
   static host, Dexie Cloud and pack storage. There is no Agent API to
   "expose".
6. **D-031** Cloudflare Workers/D1/R2 default, and "BackendPort" now wraps
   Dexie Cloud. The status says "OPEN → default applies", so the agent
   **would build Workers today**.
7. **D-032** three bearer tokens and `?key=` READ_TOKEN vs. Dexie Cloud
   client credentials. A table-scoped agent token is not available
   (verified scope list).
8. **D-034** OpenAPI 3.1 at `/openapi.json` vs. Dexie Cloud's own REST.
   There is no server to serve it.
9. **D-012** "Backend language: TypeScript". There is no backend, and
   `dexie-cloud-addon` is not in the locked dependency list, so the agent
   would log it as an "outside dependency".
10. **D-013** "only its own origin at runtime" vs. Dexie Cloud sync (a
    third-party origin) and packs on R2. It needs an explicit carve-out:
    "sync endpoint allowed, optional, silent-with-indicator".
11. **D-016** "input without crs is rejected" vs. proposals written directly
    to the table by agents (no rejection point). Validation moves to
    acceptance time (M-2).
12. **GLOSSARY** "Agent (external) = ChatGPT … AGENT_TOKEN/READ_TOKEN"
    vs. the brief ("raw ChatGPT is NOT the assumed agent"; tokens dropped).
    The Sync row cites D-024.
13. **GLOSSARY** "Identifier: ULID, generated client-side". This must be
    confirmed compatible with Dexie Cloud primary-key rules (UNVERIFIED that
    arbitrary client strings are accepted without the `@` auto-id
    convention).
14. **Precedence rule** "the agent must fix the other document". Combined
    with stale LOCKED entries, this actively drives the agent toward the old
    architecture (B-1, H-2).

### Brief versus DECISIONS.md

15. The brief §5 says "D-015, D-016 (WGS-84 canonical; imports must declare
    crs…) remain intended". In DECISIONS.md, **D-015 is "App updates are
    user-controlled"**, not CRS. The ID is mislabelled in the brief. Both
    should remain, but the brief's citation is wrong.
16. The brief says "D-018's rationale 'terms restrictions on caching tiles'
    is UNVERIFIED". D-018 is LOCKED with that rationale. Keep the decision,
    but mark the rationale as unverified, or the agent may cite it in the
    CAVEATS doc as fact.
17. D-031 "reachability from China is NOT a requirement" vs. the brief's
    hope for sync and agent proposals during the trip (Q6).
18. D-022 references "TEST_PLAN § Map acceptance", which does not exist,
    and D-041 references the AGENTS.md DoD, which does not exist. These are
    dangling normative references (B-5).

### Weak assumptions

19. "Playwright WebKit" is treated as an iOS proxy. On Linux it has no
    standalone mode, no `DeviceOrientationEvent.requestPermission`, no
    iOS storage policy, and no SW network interception (SW events are
    Chromium-only, verified). WebKit e2e must be labelled best-effort.
20. "Pre-flight unit/smoke tests" assumes they can prove readiness. Most
    trip-critical behaviour (real GPS in China, compass, standby/resume, OTP
    in the standalone PWA, Home Screen install, Amap hand-off, behaviour
    after the iOS update prompt) is human-only. HUMAN_TASKS needs exact
    steps for each: HT-DEV-01 install ×3, HT-LOC-01 permission prompt and
    re-prompt after relaunch, HT-LOC-02 heading vs. a known landmark
    (±15°), HT-LOC-03 standby 10 min → resume shows a fresh fix within
    15 s, HT-LOC-04 iPad location behaviour, HT-DXC-01 OTP login in
    standalone mode on each device, HT-DXC-02 offline edit on two devices
    → merge, HT-DXC-03 production seat, HT-HOST-01 domain/Pages/scoped
    token creation, HT-DXC-00 create dev and prod DBs and whitelist the
    origins, HT-MAP-01 label review, HT-NAV-01 deep links, and HT-GATE
    (checklist above).
21. D-050's soft cap of 600 MB is fine for iOS quota, but the first
    download of about 600 MB over hotel Wi-Fi is not. Pack sizes must be
    shown before the trip and downloaded in Singapore.
22. Hosting recommendation (Q3): Cloudflare Pages (direct upload with
    `wrangler` from a green tag). It supports `_headers` (for `no-cache` on
    `sw.js` and `index.html`, long cache on hashed assets and pack chunks),
    20,000 files, 25 MiB per file (fits chunked packs), dedup-by-hash
    uploads, preview URLs, and deployments retained for rollback. GitHub
    Pages lacks custom headers and a scriptable rollback. Netlify works but
    adds nothing here.

---

## 4. VERIFIED vs UNVERIFIED

**VERIFIED (fetched this session)**
- Cloudflare Pages: 25 MiB maximum per asset (larger files → R2); Free plan
  20,000 files per site; deployments kept 30 days, with the 100 most recent
  plus the current production deployment always kept; a deleted deployment
  cannot be rolled back. Source: developers.cloudflare.com/pages/platform/limits.
- Dexie Cloud REST scopes: ACCESS_DB, IMPERSONATE, MANAGE_DB, GLOBAL_READ,
  GLOBAL_WRITE, DELETE_DB. No per-table token scoping is documented.
  `/my/<table>` acts as a user. Impersonation via `claims` needs
  IMPERSONATE. Source: dexie.org/cloud/docs/rest-api.
- Dexie Cloud pricing page: 3 free production seats; evaluation users get
  30 active days, then offline-only with no sync; demo users are unlimited,
  never expire and have no credentials (imported via CLI `demoUsers.json`).
  Storage is listed as 100 MB but elsewhere as 25 MB objects + 75 MB blobs
  with 1,000 blob writes/month. The page is internally inconsistent.
- Dexie Cloud login: OTP is the default; `db.cloud.login()` accepts
  `grant_type: 'otp' | 'demo'`; sessions last months unless the user logs
  out.
- Lighthouse PWA audits are deprecated (Chrome docs caution note).
- Playwright: service-worker network events and routing are Chromium-only.

**UNVERIFIED**
- Whether Dexie Cloud demo users can log in non-interactively in e2e (the
  `grant_type: 'demo'` existence is verified; the exact test flow is not).
- Whether data created before the first login merges into the account.
- Dexie Cloud realm roles enforcing add-only on a single table (needs
  spike S-02).
- Whether Dexie Cloud accepts arbitrary client ULIDs as primary keys.
- Amap URI `coordinate=wgs84` (D-017). Not confirmed in this session.
- Apple Maps URL coordinate interpretation inside China.
- `context.setOffline` effect on SW fetches (the docs do not say). Hence the
  recommendation to kill the server instead.
- Reachability of `*.pages.dev`, `*.github.io` and Dexie Cloud endpoints
  from inside China, on hotel Wi-Fi versus Singapore roaming.
- Protomaps daily-build retention period, and Planetiler byte-level
  determinism.
- Wi-Fi-only iPad has no GNSS (consistent with general knowledge; not
  fetched).
