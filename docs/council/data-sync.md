# Council report: Data model, sync (Dexie Cloud) and offline integrity

Reviewer lens: data model, Dexie Cloud sync, offline integrity, iOS storage, data-loss paths.
Date: 2026-12-06. Sources were checked against dexie.org docs, the `dexie-cloud-addon@4.4.16`
npm package (latest stable, published 2026-10-19), webkit.org and WebKit Bugzilla. See section 4.

---

## 1. TOP FINDINGS

### BLOCKER

**B1. "No login" cannot be met as written. Dexie Cloud identity also has data-loss traps.**
- Missing: Dexie Cloud syncs only for an authenticated user. The built-in path is an email OTP once per
  device/install. The brief says "no login", and D-001 says "no login screen". Neither says how this is resolved.
- Traps I verified in the addon source (4.4.16):
  - `logout()` clears **every** table in the Dexie database (only `$jobs`/`$syncState` survive). If there are
    unsynced changes, the user is asked to confirm deleting them.
  - Logging in as a **different** user than before also calls `logout()`. One typo'd email on a second device
    creates a second, empty account. A typo'd email on a device that already has data either uploads that data to
    the wrong account or wipes the device.
  - `socialAuth` defaults to `true`, which adds OAuth providers. OAuth redirects out of an iOS standalone PWA.
  - Pricing page: *evaluation* users get 30 active days. After that, sync stops until they are upgraded to
    production. Planning in the weeks before the trip could use up those 30 days during the trip.
- Proposed requirement:
  - "The app uses `requireAuth: false`, `customLoginGui: true` and `socialAuth: false`. It is fully usable before
    and without login.
  - Login is a one-time, per-device step that only the Readiness screen offers. The screen pre-fills and shows
    the expected account email from build config, and refuses any other address.
  - The UI has no logout action.
  - HUMAN_TASKS includes marking the owner's account as a production user in Dexie Cloud Manager. Readiness
    shows 'sync account: production' as a pass/fail."

**B2. D-024's merge model does not match Dexie Cloud. The note "conflict copy" cannot be built as written.**
- Missing: D-024 specifies:
  - an HLC `updated_at` and `device_id`;
  - per-entity LWW;
  - a "Conflict copy" for concurrent note-body edits.
- Dexie Cloud (verified, consistency docs) does something different:
  - It merges **per property**: `update()` / object-form `modify()` merge property by property.
  - The later client operation wins, using the client timestamp adjusted for that client's server time-diff.
  - `put()` replaces the whole object.
  - REST `POST` is an upsert that **replaces** the object.
- So a concurrent edit to `Note.body` silently loses one side. By the time the app could detect a conflict, the
  losing text is gone. A builder told to "implement D-024" would write a second HLC/merge layer on top of
  Dexie Cloud. That layer would be dead or contradictory code.
- Proposed requirement:
  - "Sync ordering and merge are delegated to Dexie Cloud. The app never implements HLC or merge logic.
  - Entity edits use `update()` with only the changed properties. `put()` of an existing synced entity is
    forbidden (lint/test enforced).
  - Each save of a note body appends an immutable `NoteRevision {id, note_id, parent_revision_id, body,
    device_id, created_at}`. `Note.body` is a cache of the head revision.
  - Two non-deleted revisions with the same `parent_revision_id` are a conflict. The app shows the
    'Conflict copy' UI for them. No revision text is ever lost."

**B3. Schema migration with Dexie Cloud plus user-controlled updates (D-015) has no rules.**
- Missing: Dexie Cloud best practices (verified) say:
  - "Don't use Version.upgrade() except for non-synced tables."
  - "Never change the primary keys of a table."
  - A real migration means export → transform → import into a **new** database.
- D-015 lets devices run different app versions for days. Data written by app N+1 will reach app N and the
  other way round.
- If the builder maps records to typed objects and writes them back, an older app drops fields it does not know.
  It also crashes on enum values it does not know, for example a new `category`.
- Proposed requirement:
  - "Synced-table schema changes are additive only: new optional properties, new tables, new indexes. No
    `upgrade()` touches a synced table.
  - Every reader tolerates missing and unknown properties and unknown enum values (rendered as `other`).
  - Every write preserves properties it does not know (round-trip test).
  - App version N must read and write data produced by N+1 without loss. CI tests this with a fixture DB from
    the previous release.
  - Any non-additive change is a `Decision challenge`, not an agent task."

**B4. There is no classification of synced vs device-local data. Device-local state must survive a Dexie Cloud
logout or re-login.**
- Missing: Some state must never sync:
  - `device_id`;
  - region-pack install state;
  - permission and compass-calibration state;
  - the last-known location cache;
  - staged-update state;
  - download progress.
- With one Dexie database, the builder will sync it all by default. For example, the iPad would then "know" the
  iPhone's packs are installed. Even `unsyncedTables` are cleared by `logout()`, because the addon clears all
  tables. A pack registry wiped that way leaves hundreds of MB of orphaned OPFS files.
- Proposed requirement:
  - "DATA_MODEL.md tags every table `synced` or `device-local`.
  - Device-local tables live in a **separate** Dexie database (`travelogue-device`) that has no cloud addon.
  - A test asserts that a simulated logout leaves `travelogue-device` and OPFS pack files intact. It also asserts
    that no device-local field appears in a sync payload."

### HIGH

**H1. The realm design decides whether agents can read the data at all, and Proposals-only writes cannot be
enforced through client scopes.**
- Missing: By default, objects go to the creator's **private realm** (verified).
- An agent client can read them only with `GLOBAL_READ`. Client scopes are database-wide, with no per-table
  scoping (verified, REST and CLI docs). So "agent may only create Proposals" (D-033) can only be enforced in one
  of two ways:
  - (a) Put trip data in a shared realm and make the agent's user a member with `permissions: {add:
    ['proposals']}`. Whether add-only members can read the realm, and how an agent accepts an invite via REST,
    is UNVERIFIED.
  - (b) Trust the agent with `GLOBAL_WRITE`, with convention-only scoping.
- Retrofitting realms after data exists means changing `realmId` on every object.
- Proposed requirement:
  - "All synced trip objects carry `realmId = <deterministic trip realm id>`. The first device creates it; other
    devices derive the same id, so it is never duplicated.
  - Spike S-DX1 proves that an agent can read via REST, add a Proposal, and be denied an update to a Place.
    The result is recorded in PROGRESS.md.
  - Fallback if S-DX1 fails: the agent client gets `GLOBAL_READ`+`GLOBAL_WRITE`+`ACCESS_DB`. The PWA then shows
    any non-Proposal object whose `owner` is not the user in a 'Written by agent' review list."

**H2. Blob/photo storage: plan cap, eager download to every device, and blob GC.**
- Missing:
  - Free plan is 100 MB "storage" (whether blobs count is UNVERIFIED). At 1600 px / q0.8, one photo is roughly
    250-500 KB, so about 200-400 photos fill it.
  - Pro: 1 GB object + 20 GB blob per 25-seat pack. The pricing page shows two different prices: €0.12/user/mo
    in the plan list and €3/mo per 25 seats in the table.
  - `blobMode` defaults to **`'eager'`** (verified in 4.4.16 typings; the docs page wrongly says lazy). Every
    device therefore downloads every photo, including the iPad, competing with map packs.
  - Unreferenced blobs are permanently deleted after 1 hour (verified). Hard-deleting an Asset row, or nulling
    its blob, destroys the image for good. That contradicts "nothing is ever hard deleted".
  - Uploads are not resumable (verified).
- Proposed requirement:
  - "`Asset` holds `{id, note_ids?, place_id?, mime, width, height, bytes, thumb: Blob(≤320px), full:
    Blob(≤1600px), taken_at?, exif_gps?, deleted_at?}`.
  - Assets are soft-deleted only.
  - `blobMode` is set explicitly; default per Q2.
  - Readiness shows `db.cloud.blobProgress` (blobs/bytes remaining) and fails if any referenced blob is not local
    on this device."

**H3. EXIF GPS will usually be absent on iOS, so D-026's "offered as the place suggestion" mostly won't work.**
- Missing: iOS Safari strips GPS from file-input photos by default. Users can re-enable it per pick via the
  picker's "Options" (iOS 17+). WebKit bug 263192 ("Uploading from camera on iOS unconditionally strips EXIF GPS")
  is still REOPENED.
- EXIF `DateTimeOriginal` has no timezone unless `OffsetTimeOriginal` is present.
- Proposed requirement:
  - "A photo's location suggestion uses the first available of:
    1. EXIF GPS;
    2. the nearest Breadcrumb within ±10 min of `taken_at`;
    3. the device location if the photo was captured in-app within the last 2 min;
    4. none.
  - The suggestion's `source` is stored.
  - `taken_at` without an offset is interpreted in the device timezone and flagged `tz_assumed=true`.
  - GPS is stripped from the stored blob in all cases (fixture test with a GPS-tagged HEIC and JPEG)."

**H4. Data-loss paths are not enumerated, and there is no device-independent backup.**
- Missing:
  - Eviction removes a whole origin: IndexedDB, OPFS and caches together.
  - Deleting the Home Screen icon very likely deletes its storage (UNVERIFIED).
  - The PWA does **not** share storage with Safari (WebKit, "by design"). A login or pack download done in a
    Safari tab is invisible to the installed app.
  - Only unsynced changes are at risk when a device is lost. Nothing tells the user how many there are.
- Proposed requirement:
  - "A sync-health indicator shows unsynced-change count and last successful sync time. It turns amber when
    online with unsynced changes for more than 10 min.
  - Readiness fails if `navigator.storage.persisted()` is false after requesting, if run outside standalone mode,
    or if unsynced count > 0.
  - Settings offers 'Export everything' as an offline, self-contained zip: NDJSON per table + asset files +
    `manifest.json` with `SCHEMA_VERSION` and counts. A matching idempotent import upserts by id and never
    deletes. Round-trip is property-tested."

**H5. Chronicle generation rules are unspecified. The builder will hook Dexie and produce duplicates.**
- Missing:
  - Which writes produce events. If generated in Dexie hooks or middleware, sync-applied remote changes may emit
    events again on every device (UNVERIFIED whether hooks fire on sync applies). Remote events already arrive
    as synced ChronicleEvent rows.
  - Coalescing: typing in a note would otherwise create thousands of events.
  - What an event stores: without a title snapshot, a deleted Place cannot be described.
  - Where the "What's new" seen-marker lives.
  - Whether agent proposals and accepts appear.
- Proposed requirement:
  - "ChronicleEvents are written only by the repository layer, for local-origin mutations, in the **same
    transaction** as the mutation: `{id, entity_type, entity_id, op, label_snapshot, actor: device_id|agent:<name>,
    occurred_at(ISO+offset)}`.
  - Edits to one entity by one device within 10 min coalesce into one event.
  - Events are append-only and never updated or deleted.
  - Applying a sync batch creates zero ChronicleEvents."

**H6. Test isolation from the live trip database is not stated.**
- Missing: An autonomous loop running Playwright/e2e against the real `databaseUrl` writes test Places into the
  user's trip. Dexie Cloud origins must also be whitelisted: localhost, preview URLs, and the production host.
- Proposed requirement:
  - "There are two Dexie Cloud databases: `dev` (agent-owned, used by all automated tests, with demo/eval users)
    and `prod` (human-provisioned).
  - The prod `databaseUrl` is injected only in the production build. Unit and e2e tests fail fast if they detect
    the prod URL.
  - The agent never holds prod client credentials with write scopes."

**H7. Region-pack versioning, storage and download resilience are under-specified.**
- Missing:
  - Where packs live (OPFS vs Cache API; the brief verified that the Cache API cannot resume or serve ranges).
  - The manifest format.
  - How the app style stays compatible with a pack's tile schema.
  - How an update swaps files atomically.
  - What happens when there isn't 2× space.
  - That iOS suspends a backgrounded PWA, so downloads stop when the screen locks.
  - "Version" for packs breaks GLOSSARY's rule that "version" means only app/schema version.
- Proposed requirement:
  - "`packs.json` on the static host lists `{pack_id, region_id, build_id (OSM extract date + content hash),
    tile_schema, bytes, sha256, chunk_sha256[], url, min_app_version}`.
  - Download uses HTTP Range in fixed 8 MB chunks written to OPFS. Each chunk is verified, and progress is
    persisted after each chunk, so it resumes after app kill.
  - A new build is downloaded beside the old one and activated only after the full sha256 verifies. The old file
    is deleted after activation.
  - The app refuses to activate a pack whose `tile_schema` is not supported by the bundled style.
  - Readiness shows required free space (pack bytes + 200 MB reserve) from `estimate()` before starting."

### MEDIUM

**M1. Bilingual name/address model.**
- `{zh, en}` as nested objects invites whole-object overwrites and awkward indexes.
- Unanswered: which field is required, where pinyin goes, how Traditional/full-width input is normalised, and
  which name is searched or used for Amap deep links.
- Proposed requirement:
  - "Place/Area store flat `name_zh?`, `name_en?`, `name_pinyin?`, `addr_zh?`, `addr_en?`. At least one name is
    required.
  - Search matches normalised (NFKC, case-folded, whitespace-collapsed) zh, en and pinyin.
  - Deep links prefer `name_zh`."

**M2. `Place.status = visited` duplicates `Visit`.**
- Two sources of truth, which can diverge across devices.
- Proposed requirement: "`visited` is derived: a Place is visited iff it has ≥1 non-deleted Visit. Stored status
  is limited to `idea|planned|skipped`, and the UI shows the derived state."
- Changing this touches the GLOSSARY closed enum, so it needs a DECISIONS change.

**M3. Link arrays.**
- Note↔Place/Area links stored as arrays get overwritten under property-level LWW.
- Proposed requirement: "Link arrays are mutated only via Dexie `add()`/`remove()` PropModifications. Dexie
  Cloud merges these consistently (verified). Whole-array assignment is forbidden."

**M4. Breadcrumb volume vs sync rate limits.**
- The pricing page gives conflicting Free limits: "20 requests per second" vs "50 per 5 minutes per user". Pro:
  200 per 5 min.
- With eager sync, a write every 5 s produces about 60 syncs per 5 min.
- Proposed requirement: "Breadcrumbs are buffered locally and committed to the synced table in batches at most
  once per 2 min (and on check-in or app hide). Sustained recording must keep sync requests ≤ 20 per 5 min
  (measured in e2e via request count)."

**M5. Service-worker sync.**
- The addon disables its SW strategy for UA `Safari/` ≤ 605, which covers all modern Safari (verified in source).
- iOS standalone PWAs may not carry the `Safari/` token, which would re-enable the crash-prone SW path
  (UNVERIFIED).
- vite-plugin-pwa `injectManifest` would also need to import the Dexie Cloud SW.
- Proposed requirement: "`tryUseServiceWorker: false`. Sync runs only in the page while the app is foregrounded.
  The app triggers `db.cloud.sync()` on `visibilitychange`→visible and on `online`."

**M6. Notes, Markdown and assets.**
- Markdown `![](asset:<id>)` can point to an asset not yet synced or downloaded.
- Note bodies over 32,768 chars are offloaded as blobs in sync (verified). That is fine, but they are lazily
  resolvable on other devices.
- Proposed requirement:
  - "The renderer shows a sized placeholder with state (`syncing` / `not on this device` / `missing`) for
    unresolved asset refs and never throws.
  - Assets referenced by any NoteRevision are never auto-deleted.
  - Markdown tables follow GFM, and round-trip through the editor without reformatting (golden test)."

**M7. D-013 vs the Dexie Cloud runtime domain.**
- See section 3. The amendment must state that sync failure is silent-with-indicator and that the app never
  blocks on it.

### LOW

**L1.** `databaseUrl` is part of the IndexedDB name (`nameSuffix` default). Switching cloud databases, for example
dev→prod or a re-created DB, makes the local DB appear empty. Requirement: "`databaseUrl` is fixed per build
channel. Changing it is a human-run migration with export first."

**L2.** "Days" grouping uses the stored offset. Singapore and China are both UTC+8, but Recap must group by the
stored offset, not the current device timezone. Requirement: day key = date part of the stored ISO string.

**L3.** Proposal payloads from agents need schema validation and size caps. Proposed requirement: "Proposal
payload ≤ 256 KB. A Proposal that fails validation is shown as `invalid` with the error. Agents may not attach
blobs in v1."

**L4.** First-run singletons. Each device creating a synced "trip"/"settings" row before first sync makes
duplicates. Proposed requirement: "No synced row is created automatically before first sync, except
deterministic-id rows. Private singletons use `#`-prefixed ids per Dexie Cloud best practice."

---

## 2. QUESTIONS FOR THE USER

**Q1. Is a one-time email code per device acceptable as "no login"?**
- Options:
  - (a) One OTP per device, done once in Readiness, never again; no logout button.
  - (b) A custom auth endpoint via `fetchTokens` and our own server, with QR pairing. This brings back a
    self-built backend, which we just removed.
  - (c) No cloud sync on some devices (manual export/import).
- Default: (a).
- If wrong: the user feels misled by "no login". Under (b), we must host and secure a token server, which
  contradicts "avoid self-built sync".

**Q2. Photo storage: Free plan or paid Pro, and should every device hold every photo?**
- Options:
  - (a) Pro (single-digit €/month), `blobMode: 'eager'` on phones and `'lazy'` on iPad.
  - (b) Free plan, with photos that stay local-only (unsynced) unless starred.
  - (c) Free plan, eager everywhere, accepting a hard stop near 100 MB.
- Default: (a), because cost is "not an issue".
- If wrong: on Free, sync stops mid-trip when the cap is hit (behaviour at cap UNVERIFIED). With eager on a small
  iPad, photos compete with map packs.

**Q3. Concurrent note edits: how much safety?**
- Options:
  - (a) Append-only NoteRevisions plus a "Conflict copy" UI.
  - (b) Y.js CRDT bodies via y-dexie (auto-merge; Markdown may interleave oddly; heavier).
  - (c) Accept last-writer-wins on the whole body.
- Default: (a).
- If wrong: (c) silently loses diary text, which goes against D-040. Choosing (b) later is a non-additive change
  to the Note shape.

**Q4. Is "What's new" seen per device or once for all devices?**
- Options:
  - (a) Per device (device-local marker).
  - (b) Global (synced marker; reading on the iPhone clears it on the iPad).
- Default: (a).
- If wrong: with (a), he re-reads the same digest on each device. With (b), the iPad never shows what the iPhone
  already showed.

**Q5. How much do you trust external agents?**
- Options:
  - (a) Least-privilege agent user (add Proposals only), subject to spike S-DX1.
  - (b) Full-access client credentials, with Proposals by convention and a "written by agent" review list.
- Default: (a) with fallback to (b).
- If wrong: (b) lets a misbehaving agent overwrite Places through REST replace semantics.

**Q6. Breadcrumbs: sync them, and for how long?**
- Options:
  - (a) Sync batched, keep forever.
  - (b) Device-local, kept 30 days, only Visits sync.
  - (c) Sync downsampled (1 per 30 s).
- Default: (c).
- If wrong: (a) adds rate-limit and storage pressure. (b) means the Recap map is empty on other devices and
  after device loss.

**Q7. Pack updates when space is tight.**
- Options:
  - (a) Always download beside the old pack and refuse if there isn't room.
  - (b) Delete the old pack first (no map until the new one finishes).
- Default: (a).
- If wrong: with (b), losing connectivity mid-update leaves no map in China.

**Q8. Primary display language for names.**
- Options:
  - (a) Chinese primary, English secondary.
  - (b) English primary, Chinese secondary (show-the-taxi-driver button).
  - (c) A per-device toggle.
- Default: (a), consistent with D-019.
- If wrong: lists are hard to scan for him. This changes only UI, not data, if M1 is adopted.

---

## 3. CONTRADICTIONS / WEAK ASSUMPTIONS

1. **D-001 / brief "no login"** vs Dexie Cloud OTP-per-device (B1). Must be reworded to "no accounts to manage;
   one-time device enrolment".
2. **D-013 "only its own origin at runtime"** forbids the Dexie Cloud endpoint (a third-party origin, with
   WebSocket). A static pack host on a different origin would also be forbidden. Needs an explicit allow-list.
3. **D-024** (HLC, `device_id` merge, per-entity LWW, "nothing is ever hard deleted on the server"):
   - It is superseded per the brief, but GLOSSARY still says "Sync ordering uses `updated_at` HLC strings" and
     "Sync … D-024".
   - Dexie Cloud does property-level LWW and real deletes, and blob GC is permanent after 1 h.
   - Soft-delete must become an app rule (`deleted_at`), not a server property.
4. **GLOSSARY** still names `AGENT_TOKEN`/`READ_TOKEN` and "ChatGPT". The brief says raw ChatGPT is not the
   assumed agent and D-032 is replaced.
5. **D-026** "uploaded to object storage on sync" and **D-021** "uploaded to object storage (D-031)":
   - Assets now go to Dexie Cloud blobs.
   - Packs (≈500 MB, which need range reads) must **not** go to Dexie Cloud: no resumable upload, no documented
     range download.
   - The pack host is unassigned.
6. **D-026** assumes EXIF GPS is available. On iOS it usually is not (H3).
7. **D-028** "note-level revision history *may* be kept". "May" lets the builder skip it. Under Dexie Cloud it is
   the only way to satisfy D-040 for notes (B2), so it must be "shall".
8. **D-040 "no data-loss paths"** is not achievable as an absolute. Whole-origin eviction, icon deletion and
   lost-device unsynced changes exist. Restate it as enumerated paths, each with a mitigation and test (H4).
9. **D-015** (staged, user-tapped updates) implies mixed app versions across devices. That makes forward/backward
   data compatibility mandatory, and no decision states it (B3).
10. **GLOSSARY "version" rule** vs region-pack builds that need versioning (H7). Use `build_id`, not "version".
11. **GLOSSARY Device: `device_id` "generated at first run"**: where it is stored (B4) is not said. If it is in a
    synced or cleared table, logout or reinstall silently changes it.
12. **Brief: "export endpoint limited to 25/10 min"**: I could not find any export endpoint in the REST docs.
    Export is via `npx dexie-cloud export` (CLI). Treat the 25/10 min figure as UNVERIFIED.
13. **Brief: "production $0.12/user/mo"**: the pricing page shows €, and its plan list and table disagree
    (€0.12/user vs €3 per 25 seats). Free also has a 30-active-day *evaluation* expiry for non-production users,
    which the brief omits.
14. **Brief: iPad "first sync … while online"**: a Wi-Fi-only iPad in China syncs over hotel Wi-Fi, where Dexie
    Cloud reachability is UNVERIFIED. It may effectively depend on the iPhone hotspot. Readiness/HUMAN_TASKS
    should test sync over the iPhone hotspot.

---

## 4. VERIFIED vs UNVERIFIED

### VERIFIED

**Dexie Cloud docs and the addon 4.4.16 source/typings:**
- Merge semantics:
  - property-level merge for `update()`/`modify()`;
  - `put()` replaces the whole object;
  - LWW by client timestamp adjusted for server time-diff;
  - atomic transactions with server rollback;
  - set/number `add()`/`remove()` merge consistently.
- Keys: string keys only, `@id` or your own globally unique strings (ULIDs fine), and "never change primary keys".
- Migrations: "Don't use Version.upgrade() except for non-synced tables". Real migrations are export → transform
  → import.
- Realms: default `realmId` = creator's private realm. Permissions are `add`/`update`/`manage` per table per realm.
  `rlm-public` is readable by all.
- REST:
  - `POST /token` with client_credentials; the access token lasts 1 h.
  - Scopes are `ACCESS_DB`, `IMPERSONATE`, `MANAGE_DB`, `GLOBAL_READ`, `GLOBAL_WRITE`, `DELETE_DB`. They are
    database-wide, with no per-table scoping documented.
  - `POST /all/<table>` replaces existing objects and requires `realmId`.
  - Extra clients come from `npx dexie-cloud authorize <email> --scopes`.
  - Rotated keys have a 7-day grace period.
- CLI: `export` writes a zip (`data.ndjson`, `blobs.dcbl`), and `import` is additive (null deletes).
- Blob offloading:
  - Blobs/Files are always offloaded.
  - No resumable uploads.
  - Unreferenced blobs are deleted after a 1 h grace.
  - `blobProgress` observable exists.
  - `blobMode` defaults to `'eager'` (typings, 4.4.16). The docs page says lazy, so the typings win.
  - `largeStringThreshold` defaults to 32,768 and is the max.
- Logout and re-login: `logout()` clears all tables except `$jobs`/`$syncState`, with a confirm if there are
  unsynced changes. Re-login as a different user triggers logout.
- Options: `socialAuth` defaults to true. Data created before login is uploaded on login (tutorial FAQ). The
  default session "lasts for months".
- Service worker: the SW sync strategy is disabled for Safari UA version ≤ 605 and for Firefox.
- Versions: `dexie-cloud-addon` latest is 4.4.16 (npm), and `y-dexie` is 4.4.0.
- Pricing page: Free = 3 production users, 100 MB, 10 connections. Evaluation users get 30 active days, then sync
  stops. Pro = 1 GB object / 20 GB blob per 25 seats; blob overage €0.05/GB/mo.

**WebKit storage policy (iOS 17+):**
- Browser apps get an origin quota of up to 60% of disk, overall 80%. Home Screen web apps get the same quotas as
  the browser.
- Eviction is LRU by origin.
- `persist()` is granted heuristically, for example when the site is a Home Screen web app.

**Other WebKit facts:**
- WebKit bug 181849: Home Screen apps do not share storage with Safari ("by design").
- WebKit bug 257534 and Apple forums: iOS strips GPS from file-input photos by default. iOS 17 adds a user-facing
  "Options" location toggle in the picker.
- WebKit bug 263192 (camera uploads strip GPS) is REOPENED.

### UNVERIFIED
- Whether the Free 100 MB includes blob storage, and what happens at the cap. Which Free rate limit applies (page
  contradicts itself).
- Whether add-only realm members can read other tables in the realm, and how an agent user accepts membership
  via REST.
- Whether Dexie hooks/middleware fire for sync-applied remote changes.
- Update-vs-delete conflict outcome in Dexie Cloud (docs silent).
- Whether iOS standalone PWAs' UA contains `Safari/` (affects the addon's SW gating).
- Refresh-token lifetime ("months") and offline behaviour when it expires.
- Dexie Cloud reachability and latency from inside China on local Wi-Fi.
- Whether deleting the Home Screen icon, or "Clear History and Website Data", wipes the PWA's IndexedDB/OPFS.
- Whether WebKit's OPFS `createWritable` and Screen Wake Lock behave reliably in iOS standalone mode for
  multi-hundred-MB downloads.
- Whether the brief's "export endpoint 25/10 min" exists.
- Whether demo users (`grant_type: 'demo'`) could serve as a login-free production identity (docs say only that
  they exist and have no passwords).

### Data invariants to property-test (fast-check, Vitest)
1. **Unknown-field preservation:** for any synced record with arbitrary extra properties, load → edit one field →
   save leaves every other property byte-identical.
2. **No lost note text:** for any interleaving of edits from 2-3 simulated devices, the union of NoteRevision
   bodies contains every body ever saved. Every pair of sibling revisions yields exactly one Conflict copy.
3. **Chronicle atomicity:** for any sequence of local mutations (including failed or aborted transactions), the
   ChronicleEvents (after coalescing) correspond 1:1 to committed mutations. Applying any remote sync batch adds 0
   events.
4. **Coordinates:** every stored coordinate is finite, `lng∈[-180,180]`, `lat∈[-90,90]`, in `[lng,lat]` order.
   `toWGS84(fromWGS84(p, gcj02))` round-trips within 1 m inside China's bbox and is the identity outside it.
5. **Export/import idempotence:** for any DB state, `import(export(db))` into an empty DB equals the DB, and
   importing twice equals importing once.
6. **Soft delete:** no repository operation hard-deletes an Asset, Note, NoteRevision, Place, Area, Visit or
   ChronicleEvent. Every Markdown `asset:` ref in any revision resolves to an Asset row.
7. **Derived visited:** a Place is shown as visited iff it has ≥1 non-deleted Visit, under any order of
   Visit create/delete.
8. **Device-local isolation:** no property from a `device-local` table ever appears in a serialised sync payload.
   Simulated logout leaves the device DB unchanged.
9. **Bilingual:** every Place/Area has ≥1 non-empty name after any edit sequence. Search normalisation is
   idempotent.
10. **Pack integrity:** for any chunk-failure/kill pattern during download, the active pack is always either the
    previous verified build or a fully verified new build, never partial.
