# Council report — Agent integration, API surface, trust and safety

Reviewer lens: user <-> PWA <-> external agent gateway. Date: 2026-12-06.
Inputs: docs/council/BRIEF.md, docs/DECISIONS.md, docs/GLOSSARY.md, plus web
research (see section 4). Worked example used throughout: "Grok Bot / Muse,
propose 5 hiking spots near where I am."

---

## 1. TOP FINDINGS

### BLOCKER

**B1. The brief's model "agent writes to a `proposals` table with Dexie Cloud
server-side client credentials" gives the agent write/delete over the WHOLE
database.**
- What is missing: Dexie Cloud API-client scopes are database-wide
  (`ACCESS_DB`, `GLOBAL_READ`, `GLOBAL_WRITE`, `IMPERSONATE`, `MANAGE_DB`,
  `DELETE_DB`, `*`). `/all/<table>` writes need `GLOBAL_WRITE`, and that scope
  does not name a table. Nothing in the client-credential path limits a token
  to one table. Table-level limits exist only for END USERS, through realms,
  members and roles (`DBPermissionSet {add, update, manage}`). `IMPERSONATE`
  is no safe alternative: it lets the holder mint a token for any user,
  including the owner.
- Why it matters: if the agent holds a `GLOBAL_WRITE` secret, one
  hallucinated `DELETE /all/places/...` loop, or one prompt-injected
  instruction, hard-deletes live trip data. Those deletes then sync DOWN to
  every device's IndexedDB, so the local "source of truth" (D-023) is no
  defence. This is the same failure shape as the 2026 PocketOS/Railway
  incident: one broad token, one destructive call, and backups held on the
  same substrate.
- Proposed requirement: "REQ-AGT-AUTH-1: No credential given to an external
  agent may carry `GLOBAL_WRITE`, `MANAGE_DB`, `DELETE_DB`, `IMPERSONATE` or
  `*`. The agent writes only as a dedicated Dexie Cloud identity whose role in
  the agent realm is `{add: ["proposals"]}`, with no `manage`. A Playwright/API
  test proves that this identity gets an error when it tries to write or
  delete `places`, `notes`, `areas`, `assets` or `visits`." If spike S-AGT-1
  (finding H1) cannot produce such an identity non-interactively, the default
  flips to the thin gateway (B3).

**B2. Read scope is undefined, and the default would expose live location and
every note to a third-party agent's cloud.**
- What is missing: D-032 says the agent "may read everything". Under Dexie
  Cloud, read access follows realm membership: any member of a realm can read
  all of it. If trip data lives in one shared realm, the agent can read
  Breadcrumbs, Visits with timestamps, last-known location, private diary
  notes and EXIF-derived places. All of that would sit on Meta's or SpaceXAI's
  infrastructure. On Grok Bot it would also be shared with every other Bot on
  the account ("All Bots on your account share the same cloud computer,
  files, browser sessions, and command-line credentials").
- Why it matters: for 5 hiking spots the agent needs a region, an approximate
  position, preferences and the names of places already visited. It does not
  need a breadcrumb trail.
- Proposed requirement: "REQ-AGT-READ-1: All user entities live in the
  owner's private realm, and agents are never members of it. Agents can read
  only an `agent_context` record and their own `proposals` and
  `proposal_reviews`, all stored in a separate `agent` realm. The PWA writes
  `agent_context` only when the user taps 'Share context with agents'. It
  holds: a region id; a location rounded to 0.01° (about 1 km); `as_of`; free
  text preferences; and the visited and planned Place names, categories and
  rounded coordinates. It never holds Breadcrumbs, note bodies or Assets." A
  test asserts that an agent-identity read of any other table returns zero
  rows.

**B3. Nothing validates input on the server: no ingest boundary, no
synchronous errors, and D-016 "reject undeclared crs" cannot be enforced at
write time.**
- What is missing: once the gateway (D-031/D-034) is removed, nothing sits
  between the agent and storage. As far as is known, Dexie Cloud stores any
  JSON written to an allowed table (whether it can validate server-side is
  UNVERIFIED). The agent gets HTTP 200 for a malformed proposal. The PWA then
  finds the problem days later, possibly offline in China, and the agent
  never learns about it.
- Why it matters: autonomous agents improve only through error feedback.
  Without a boundary, "rejected" in D-016 has no defined meaning.
- Proposed requirement: "REQ-AGT-VAL-1: The PWA validates every proposal
  against `proposal.schema.json` (contract version N or N-1) when it first
  syncs. An invalid proposal is shown as 'Invalid — cannot accept' with the
  list of errors and never crashes a view. The PWA writes a
  `proposal_reviews` row with `status=invalid` and machine-readable
  `errors[]`, which the agent can read." Also: "REQ-AGT-GW-1 (escape hatch):
  `BackendPort` plus an `AgentIngestPort` allow a stateless HTTPS gateway to
  be added later. The gateway validates synchronously, returns 4xx with
  schema errors, and forwards to Dexie Cloud. UI code does not change."

### HIGH

**H1. How the agent identity gets its token is unverified and may require a
human or IMPERSONATE.**
- What is missing: an end-user token for the agent identity normally comes
  from the email-OTP flow, which needs a human. Getting one server-side needs
  a client with `IMPERSONATE`, which defeats B1. Whether `/token` supports a
  non-interactive grant for a plain end user is UNVERIFIED. Adding members by
  REST without an invite IS documented.
- Proposed requirement: "Spike S-AGT-1 (before any agent work): show that a
  credential exists which can (a) be pasted into Muse's Secure Credentials
  Store or a Grok Bot server-entry header, (b) refresh itself without a human
  for at least 30 days, and (c) has only `add` on `proposals` in the `agent`
  realm. Record the evidence in PROGRESS.md. If it fails, D-0xx flips to the
  thin gateway."

**H2. The credential lifecycle (rotation, revocation, kill-switch, backups)
is unspecified.**
- What is missing: D-032's "rotate the secret" no longer applies. Dexie
  supports `dexie-cloud clients`, `revoke <clientId>` and `rotate` (the old
  key expires after 7 days, which is too slow for an emergency). The spec
  does not say who runs these commands from where. During the trip the user
  has only phones, and the Dexie CLI needs Node.
- Proposed requirements:
  - "REQ-AGT-CRED-1: Each external agent (Muse, Grok Bot) gets its own
    identity and credential, never shared, so that one can be revoked without
    the other."
  - "REQ-AGT-CRED-2: The PWA Settings has an 'Agents' panel that can (a)
    pause an agent by having the user's devices ignore its new proposals, and
    (b) bulk-dismiss everything it has pending. This works offline and needs
    no CLI."
  - "HUMAN_TASKS lists the exact `revoke` command, and the user tests it once
    before travel."
  - "REQ-BAK-1: The PWA can export a full local snapshot (JSON plus Assets,
    zip) to the device's Files app. Readiness shows the age of the last
    snapshot and warns when it is more than 3 days old."
  - "REQ-BAK-2: Before every trip day, a scheduled `dexie-cloud export` runs
    from a machine the agents do not hold credentials for." The second part
    is a user question (Q5).

**H3. The build agent's own Dexie credentials carry the same blast radius.**
- What is missing: D-042 lets the build agent use "everything via CLIs it is
  given credentials for". The Dexie CLI includes database deletion and
  `MANAGE_DB`.
- Proposed requirement: "REQ-OPS-1: The build agent uses only a separate
  eval/test Dexie database. Production database credentials are never placed
  in the build sandbox. Schema changes to production (`dexie-cloud import`)
  are a HUMAN_TASK with a pre-written command and a mandatory export run
  immediately before."

**H4. Agent-written content is an injection and exfiltration path into the
PWA.**
- What is missing: proposal `summary` Markdown, URLs and names render inside
  the app. D-025 GFM allows raw HTML. Remote image URLs would break D-013, and
  they also act as tracking beacons: a web page that injected the agent can
  make it embed an image URL that carries the agent context. Links can carry
  `javascript:`, or point to look-alike booking or payment sites.
- Proposed requirement: "REQ-SEC-MD-1: All Markdown, including agent-origin
  Markdown and accepted Notes with `source=agent:*`, renders with raw HTML
  disabled and passes through an allowlist sanitiser. Only the `asset:` image
  scheme loads, and agents may not reference `asset:` ids. Allowed link
  schemes are `https:` and the deep-link schemes of D-017. Every external
  link shows its full hostname, opens outside the app with `rel=noopener
  noreferrer`, and needs one confirm tap. A fixture of 20 hostile payloads
  (script, img onerror, javascript:, data:, svg, remote img, RTL-override
  hostname) is part of the e2e suite and must render inert."

**H5. A wrong CRS from the agent is the most likely real error, and
`crs`-required does not catch it.**
- What is missing: agents copy coordinates from Amap, Dianping, Ctrip or
  Xiaohongshu pages (GCJ-02) and label them `wgs84`, or the reverse. A
  trailhead 100–700 m wrong breaks the main requirement (relative position
  correct).
- Proposed requirement: "REQ-AGT-GEO-1: Every proposal geometry carries
  `crs` (enum `wgs84|gcj02|bd09`) and `coord_source` (enum `amap`, `baidu`,
  `tencent`, `apple_cn`, `osm`, `gps`, `geocoded_from_address`,
  `estimated`). The PWA shows a CRS-mismatch warning when `coord_source`
  implies a different system from `crs` (e.g. `amap`+`wgs84`). The review map
  can toggle the pin between 'as declared' and 'if it were GCJ-02', so the
  user can choose against the basemap."

**H6. The schema the agent must fill is not specified (the agent will invent
one).**
- Proposed requirement (DATA_MODEL/AGENT_API):
  - "Proposal = { `id` (agent-generated ULID, also the idempotency key),
    `contract_version`, `batch_id`, `batch_title`, `agent_label`,
    `created_at`, `kind` (`place`|`area`|`note`), `payload`, `sources[]`
    (≥1 for place/area: `{url, title, retrieved_at}`), `confidence`
    (`high|medium|low`) with `confidence_reason` (≤200 chars),
    `valid_until?` }."
  - "Place payload = { `name_zh` (required), `name_en` (required),
    `name_pinyin?`, `category` (GLOSSARY enum), geometry + `crs` +
    `coord_source` + `accuracy_m?`, `address_zh?`, `address_en?`,
    `opening_hours_text?` and `opening_hours_checked_at?`, `fee_text?`,
    `nearest_transit_zh?`, `summary_md` (≤2,000 chars), `hike?`: {
    `length_km?`, `ascent_m?`, `duration_h?`, `difficulty?`
    (`easy|moderate|hard`), `start_end_same?` } }."
  - "No images, no Asset references, no `status` field: the user sets status
    on accept, and it defaults to `idea`."
  - `agent_label` is display text only. Identity comes from the
    authenticated owner of the row, because a self-declared name is
    spoofable when two agents share a database.

**H7. No duplicate or idempotency rules.**
- Proposed requirement:
  - "REQ-AGT-IDEM-1: The proposal `id` is chosen by the agent, and a re-POST
    of the same id while the proposal is `pending` replaces it. After the
    user has decided, the PWA ignores any change to that proposal."
  - "REQ-AGT-DUP-1: When the PWA displays a proposal, it flags 'Possible
    duplicate of <Place>' if an existing Place or pending Proposal lies
    within 150 m (after CRS conversion) and its normalised `name_zh` or
    `name_en` matches or contains the other's. Visited Places are labelled
    'Already visited'. The default action for a duplicate is 'Merge into
    existing', which appends sources and summary as a Note link."

**H8. The decision must not live in the agent-owned row.**
- What is missing: under Dexie ownership rules the agent owns its proposal
  rows and can update them. If `status: accepted` sits on that row, the agent
  can flip it or rewrite the payload after acceptance.
- Proposed requirement: "REQ-AGT-REV-1: User decisions are stored in a
  separate `proposal_reviews` table (owner = user; agent can read it, cannot
  write it): `{proposal_id, decision: accepted|edited_accepted|dismissed|invalid,
  reason?, resulting_entity_id?, decided_at, device_id}`. Accept copies the
  payload into a new entity in the user's private realm, setting
  `source=agent:<identity>` and `proposal_id`. Later edits to the proposal
  row never change the live entity."

### MEDIUM

**M1. The review UX is not specified.**
- Proposed requirement: "REQ-UI-PROP-1: The Proposals inbox groups proposals
  by `batch_id`. Each batch opens a map preview with dashed 'ghost' pins and
  numbered labels, plus each pin's distance and bearing from the current or
  last-known location. The user can accept all, accept selected, edit then
  accept, dismiss with an optional reason, or 'Snooze'. Proposals whose
  `valid_until` has passed are auto-collapsed. A badge on the map tab shows
  the pending count."

**M2. Chronicle semantics for agent activity are ambiguous, and devices will
create duplicate events.**
- What is missing: D-028 says every change to a "user-visible entity" creates
  an event. It does not say whether a Proposal counts. Each of the three
  devices independently notices "proposal arrived", so the same arrival
  could be logged three times.
- Proposed requirement: "Chronicle records `proposal_batch_received` (one per
  batch), `proposal_accepted` and `proposal_dismissed`. Arrival events use
  the deterministic id `hash(batch_id + 'received')`, so devices converge on
  one event. 'What's new' shows 'Grok Bot proposed 5 hike spots — 2
  accepted'. Recap counts only accepted entities."

**M3. Rate and volume limits are missing.** Dexie prod limits are 100
POST/DELETE per minute per user and 200 GET per minute; the eval database is
100 per 15 minutes. The token endpoint allows 100 per hour per target user.
- Proposed requirement: "Contract limits: at most 20 proposals per batch, at
  most 50 pending per agent identity, at most 16 KB JSON per proposal. The
  PWA hides any excess beyond the cap and shows 'Agent X exceeded limits' (a
  flood would otherwise fill the 100 MB free tier and the device inbox).
  Agents must cache a token for its 1-hour life and retry on 429 with
  backoff."

**M4. Discoverability and contract versioning are not specified.** D-034's
`/openapi.json` disappears with the gateway.
- Proposed requirement: "The static PWA host serves `/agent/llms.txt` (a
  plain-language contract: endpoints, auth, limits, a worked example of 5
  hike proposals, and do/don't rules including 'never DELETE', 'never put
  keys in URLs' and 'declare crs'), `/agent/proposal.schema.json` (JSON
  Schema 2020-12) and `/agent/skill.md`, which the user pastes into a Muse or
  Grok Bot saved skill. `contract_version` is an integer. The PWA accepts N
  and N-1, and shows a higher version as 'Needs app update', not as invalid.
  Contract files are generated from the same TS types as the validator (one
  source)."

**M5. The agent can open the PWA itself in its browser and become an owner
device.**
- What is missing: Grok Bot and Muse both operate websites. Dexie login is
  by email OTP. If the user, once, relays an OTP to the agent ("log in for
  me"), the agent's cloud browser holds a full owner session and long-lived
  refresh token, outside every boundary above.
- Proposed requirement: "AGENT_API.md and `/agent/llms.txt` state that an
  agent must never log in to the PWA. The Settings Devices panel lists every
  device with a session (Dexie client list, if exposed; UNVERIFIED), and the
  user can revoke one."

**M6. The agent cannot see why its proposals were dismissed, so it repeats
them.**
- Proposed requirement: "`agent_context` includes `dismissed_recently[]`
  (name_zh plus rounded coordinates, last 30 days), and `llms.txt` instructs
  agents not to re-propose these."

### LOW

**L1. Hiking routes are lines.** GLOSSARY has only Place (point) and Area
(polygon). Agents will either jam a route into a polygon or drop it. Decide
whether a `Route`/LineString or GPX attachment is in v1 (Q4).

**L2. Opening hours.** Requirement: free text plus `checked_at`. Do not
attempt OSM `opening_hours` parsing in v1. The UI shows "checked N days ago,
by agent".

**L3. Bilingual completeness.** The agent may supply only `name_en`
(translated) when there is no real Chinese name. Require `name_zh` to be the
on-the-ground name. If the agent is unsure, it sets
`confidence: low` with the reason "name_zh unverified".

**L4. Agent-origin Notes stay untrusted after acceptance.** Keep
`source=agent:*` on accepted entities permanently. Any future export of
notes to another agent wraps them in an "untrusted content" delimiter, which
blocks stored prompt injection travelling across agents.

---

## 2. QUESTIONS FOR THE USER

**Q1. What may agents READ?**
- A) Only a context snapshot you publish on demand: region, location
  rounded to about 1 km, preferences, visited and planned place names.
- B) A + all Places/Areas, without notes, Breadcrumbs or Visit times.
- C) Everything, including notes and live location.
- Recommended default: A.
- If wrong: with A, an agent cannot use diary content ("plan around what I
  wrote I liked") and has to ask in chat. With C, your movements and diary
  sit on Meta/SpaceXAI machines and are shared across all Grok Bots.

**Q2. Gateway now or later?**
- A) No gateway. Agents talk to Dexie Cloud as a restricted member
  identity. This works only if spike S-AGT-1 passes.
- B) A thin stateless gateway (Cloudflare Worker) from day one. It exposes
  REST plus a remote MCP endpoint (Streamable HTTP, API-key header), which
  both Muse and Grok Bot add natively. It validates synchronously, holds the
  Dexie credential itself, and can write only `proposals`.
- C) Paste-import only for v1 (the agent gives you JSON; you paste it).
- Recommended default: A, with automatic fallback to B if S-AGT-1 fails.
  Keep C as a zero-infrastructure fallback that is always available.
- If wrong: A without a working restricted identity pushes the builder
  toward handing the agent a `GLOBAL_WRITE` secret (finding B1). B adds one
  more deployed component to maintain during the trip.

**Q3. May agents do anything other than create new proposals?**
- A) Create only.
- B) Create, plus propose edits to existing Places (e.g. corrected hours),
  as `kind: place_patch` with a diff view.
- C) Write live entities directly.
- Recommended default: A.
- If wrong: with A, corrections arrive as duplicates, which REQ-AGT-DUP-1
  catches. With C, D-033 is broken, and a prompt-injected agent writes
  straight into your diary.

**Q4. How should hiking routes be represented?**
- A) A trailhead Place with structured hike fields (length, ascent).
- B) Add a Route (LineString) entity.
- C) A Place plus an attached GPX Asset, displayed read-only.
- Recommended default: A for v1.
- If wrong: you cannot see the trail line on the map offline, only the start
  point.

**Q5. Backups and recovery.**
- A) Local snapshot export from the PWA to Files only.
- B) A + a scheduled cloud export run from a machine the agents cannot reach
  (e.g. a GitHub Action holding an export-only key; whether export can be
  scoped below `GLOBAL_READ` is UNVERIFIED).
- C) Rely on Dexie Cloud alone.
- Recommended default: B, with A as a Readiness check.
- If wrong: with C, a single bad delete propagates to all three devices and
  nothing restores it.

**Q6. Should Muse and Grok Bot both be first-class in v1?**
- A) Both, as separate identities.
- B) One (which?), with the other added later.
- Recommended default: A, since the cost is one extra Dexie user and free
  tier allows 3 (you plus two agents = 3; whether multiple devices signed in
  with one email count as 1 user is UNVERIFIED).
- If wrong: with a single shared identity, you cannot revoke one agent
  without the other, and attribution in the Chronicle is spoofable.

**Q7. When should a proposal reach your phone?**
- A) On next sync, shown as an inbox badge only (no push, per D-004).
- B) Also as a "What's new" entry.
- Recommended default: B.
- If wrong: you miss the 5 hike suggestions until you open the inbox.

---

## 3. CONTRADICTIONS / WEAK ASSUMPTIONS

1. **Per-table scoping (brief §5 vs. Dexie Cloud).** The brief's "server-side
   client credentials; agents write to a `proposals` table" assumes credential
   scoping that Dexie API clients do not offer: their scopes are
   database-wide. Table limits exist only through end-user roles (B1, H1).
2. **GLOSSARY "Agent (external)" is stale.** It names ChatGPT and
   `AGENT_TOKEN`/`READ_TOKEN`. Brief §4 says ChatGPT is not the assumed
   agent, and D-032 is superseded. Rewrite it, or the builder will build
   tokens.
3. **D-032 `READ_TOKEN` passed as `?key=`.** This contradicts vendor guidance
   for Grok Bot (keys "Never" in the URL). URLs also leak into agent logs and
   histories. Drop it.
4. **D-016 says crs-less input is "rejected, not guessed".** With no gateway
   there is no ingest point at which to reject. Redefine "rejected" as
   "cannot be accepted in the PWA" (B3).
5. **D-024 says "nothing is ever hard deleted on the server".** Dexie REST
   `DELETE` hard-deletes, and synced deletes remove local copies. Its
   HLC/`deleted_at`/`device_id` fields also duplicate Dexie Cloud's own
   machinery. The brief says D-024 is replaced, but its no-hard-delete
   guarantee needs a new owner (REQ-BAK).
6. **D-033 records `source = "agent:<name>"` without an authenticated
   identity.** The name would be self-declared. The decision also does not
   say whether Proposals themselves are Chronicle entities (M2).
7. **D-030(4) "expose the Agent API" and D-034 OpenAPI at `/openapi.json`.**
   Under Dexie Cloud we do not host an API. D-021 also sends packs to D-031
   object storage, which is being removed. These orphaned references will
   confuse the builder.
8. **D-042 gives the build agent free rein over CLIs with credentials.**
   This conflicts with any production-safety rule (H3).
9. **Brief §4 says agent access is "not important right now"**, while §3
   lists it as an original "shall", D-030 lists it as a core backend duty,
   and AGENT_API.md is a planned deliverable. The pack must state plainly
   whether agent ingest is a v1 acceptance criterion or a post-v1 item with
   paste-import in v1.
10. **D-013 forbids third-party runtime dependencies**, yet Dexie Cloud sync
    is one. It is acceptable only if sync failure is treated as "optional,
    silent-with-indicator". Say so explicitly, so the builder does not treat
    the sync endpoint as a violation, or as a blocking dependency.
11. **Brief §4: "Muse supports skills, approvals".** Approvals are verified
    for connectors (read/write/sensitive-write classes). "Skills" as a Muse
    feature is described only by a third-party vendor article (section 4).

---

## 4. VERIFIED vs UNVERIFIED

VERIFIED (sources fetched 2026-12-06 or stored copies):
- Dexie Cloud REST:
  - `POST /token` with `client_credentials`.
  - Scopes: ACCESS_DB, IMPERSONATE, MANAGE_DB, GLOBAL_READ, GLOBAL_WRITE,
    DELETE_DB.
  - The token is valid for 1 hour.
  - `/all/` writes need GLOBAL_WRITE.
  - POST upserts and replaces existing objects.
  - `DELETE /all/<table>/<pk>` exists.
  - `/my/` acts as an end user.
  - Source: old.dexie.org/cloud/docs/rest-api.
- Dexie CLI:
  - `authorize`, `clients`, `revoke <clientId>`, `unauthorize <email>`.
  - `rotate`: the old key expires after 7 days.
  - Full-zip `export`; `import` is additive.
  - `whitelist`.
  - Source: dexie.org/cloud/docs/cli.
- Dexie access control:
  - realms, members, roles; `DBPermissionSet {add, update, manage}`.
  - `add` can list a single table.
  - Deleting others' objects needs `manage`; owners can update and delete
    their own objects.
  - Each user has a private realm whose id is the user id.
  - Members can be added through REST without an invite.
  - Sources: old.dexie.org/cloud/docs/access-control, DBPermissionSet,
    db.members.
- Dexie limits:
  - token 100/h per target user.
  - REST GET 200/min (prod), 200/15 min (eval).
  - REST POST/DELETE 100/min (prod), 100/15 min (eval).
  - export/import 25/10 min per client.
  - sync 200/5 min (prod).
  - Source: dexie.org/docs/cloud/limits.
- Grok Bot:
  - All Bots share one cloud computer, files, browser sessions and CLI
    credentials. Vendor statement: "don't use separate Bots as separate
    security boundaries".
  - Supports connectors, plugins and MCP, both remote https and stdio.
  - API keys are stored as a header or env var on the MCP server entry,
    never in the URL. OAuth tokens stay on the connector backend.
  - Adding a server needs the user to confirm.
  - Approval gates exist for deleting data and changing production systems.
  - Passwords, 2FA and CAPTCHAs stay under human control.
  - Sources: composio.dev Grok Bot guide and MCP how-to (third-party
    articles, not xAI docs).
- Muse (Meta):
  - Persistent cloud Linux VM with browser, filesystem and terminal.
  - Connectors via API or MCP; connector tools are classed as read, write or
    sensitive write, and sensitive writes need approval on every use.
  - Source: everydev.ai llms.txt.
  - Keys are entered through a Secure Credentials Store, and a network-edge
    proxy ("Sentinel") injects them, so the agent holds only a surrogate.
  - Remote Streamable-HTTP MCP is "the easy case".
  - Custom integrations are saved as skills.
  - Source for the last four points: parallel.ai, a vendor that sells an MCP
    server, so this is moderate confidence.
- PocketOS incident (April 2026): a Cursor/Claude agent deleted a Railway
  volume with one API call, wiping the production database and the
  volume-level backups. The CLI tokens had blanket cross-environment rights.
  Source: Tom's Hardware.

UNVERIFIED:
- Whether a plain end-user (non-IMPERSONATE) Dexie token can be obtained and
  refreshed non-interactively by an agent (H1, spike S-AGT-1).
- Whether Dexie Cloud supports any server-side schema validation or write
  hooks.
- Whether several devices signed in with the same email count as one Dexie
  user, and whether a member identity counts toward the 3-user free tier.
- Whether an `add`-only member can delete its own proposals. Ownership rules
  suggest yes, which is harmless, but this is not confirmed.
- How dexie-cloud-addon behaves on a device when the remote database is
  deleted or reset (does it wipe the local copy?).
- Whether Dexie exposes a per-device session list, or revocation of a single
  device's refresh token.
- Whether Dexie Cloud and the agent clouds can reach each other reliably
  (expected yes; both outside China).
- Whether Muse can call arbitrary HTTPS APIs with a custom header without
  Meta-reviewed connector submission (parallel.ai says yes via custom
  connectors; not confirmed in Meta docs).
- Any first-party xAI/SpaceXAI or Meta documentation. All claims above come
  from secondary sources. The docs.x.ai connectors page was found but not
  fetched.
