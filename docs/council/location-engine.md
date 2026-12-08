# Council report — LOCATION AND GEOSPATIAL ENGINE

Reviewer lens: location (the user calls it "the most important aspect").
Inputs: docs/council/BRIEF.md, docs/DECISIONS.md, docs/GLOSSARY.md. Date 2026-12-06.
Proposed IDs below (LOC-xx) are placeholders for REQUIREMENTS.md; "Test w/o China" says how
each requirement can be checked before departure.

Overall verdict: the brief commits to "location is the most important aspect" but
DECISIONS.md contains one paragraph on it (D-027) plus the CRS rule (D-016). Nearly every
behaviour a builder needs (fix filtering, staleness, heading source, declination, dwell
thresholds, reverse geocoding, facilities data, CRS of the device's *own* fixes, iPad
behaviour, metro gaps) is unspecified and will be invented silently. Two items are
blockers because they can silently corrupt every stored coordinate or every displayed
bearing, and neither can be detected in Singapore.

---

## 1. TOP FINDINGS

### BLOCKER

**B1. The CRS of the device's own GPS fixes is undeclared, and there is no way to detect or repair a wrong guess.**
- Missing: D-016 says external inputs must declare `crs` and undeclared input is rejected, but the
  largest input source of all, `navigator.geolocation`, has no declared CRS. iOS is
  believed to give WGS-84 (Apple DTS, VERIFIED in the brief). Android-in-China is UNVERIFIED. Photo EXIF
  (D-026) is also undeclared. A Singapore pre-flight cannot show an offset, because GCJ-02 obfuscation is only applied to
  devices/positions inside China.
- Why it matters: if one device returns GCJ-02, every Breadcrumb, Visit, check-in and
  "distance to Place" from that device is wrong by roughly 300–600 m around Nanjing, and the error
  is consistent in direction. That is exactly the "relative position" the user said must be correct. Data
  written for days before anyone notices cannot be repaired unless the raw value and the assumed CRS were stored.
- Proposed requirement text:
  - LOC-01: "Each Device has a setting `location_crs` ∈ {`wgs84`, `gcj02`} (default `wgs84`). Every
    stored fix (Breadcrumb, Visit, Place created from 'here', EXIF suggestion) stores the raw
    device coordinate, the `raw_crs` it was interpreted as, and the converted WGS-84 coordinate.
    Changing `location_crs` offers a one-tap re-projection of that device's records since a chosen time."
  - LOC-02: "A 'Check my position' calibration flow lets the user long-press his true position on the
    OSM basemap. The app reports the residual for both hypotheses (raw-as-WGS-84 vs raw-as-GCJ-02).
    If the GCJ-02 hypothesis is ≥150 m better on 2 of 2 attempts at different places, it recommends switching."
  - Test w/o China: a dev-only "simulate China device" flag applies `wgs84→gcj02` to real fixes in
    Singapore. The human runs calibration and must get a `gcj02` recommendation. Unit tests use GCJ-shifted Nanjing traces
    in Playwright (`context.setGeolocation`) for Chromium and WebKit.

**B2. Heading has no defined north reference, no declination model and no source-selection rule.**
- Missing: the brief already says iOS absolute orientation is magnetic. The W3C list describes
  `deviceorientationabsolute` as "relative to the magnetic north pole". Geolocation `coords.heading`
  (GPS course) is relative to true north by spec. WMM2025, computed for Dec 2026, gives a declination of
  **−6.2° in Nanjing, −6.1° in Hangzhou, but +0.2° in Singapore**. A missing or wrong-sign declination
  correction is therefore invisible in every Singapore test and shows up as a 6° error in China.
  Mixing compass (magnetic) and course (true) without correction produces a 6° jump when the source switches.
- Why it matters: at 300 m, 6° is about 31 m of lateral error. It is the difference between "that
  gate" and "the next gate", and the "heading cone points at the Place" check fails.
- Proposed requirement text:
  - LOC-10: "All headings shown or compared are TRUE-north degrees clockwise. Magnetic sources are
    corrected by a per-region `declination_deg` field in `regions.json` (WMM-derived, with model
    and epoch recorded). A static per-region value is acceptable because variation across a city pack is <0.3°.
    The correction lives in one function in `packages/geo`."
  - LOC-11: "Heading source rule: use GPS course when speed ≥1.5 m/s and accuracy ≤30 m for 3
    consecutive fixes. Otherwise use the compass. Hide the cone when neither qualifies, or when iOS
    `webkitCompassAccuracy` is <0 or >25°."
  - LOC-12: "Compass heading is compensated for `screen.orientation.angle` (portrait,
    landscape-left and landscape-right must agree within 5°). It is smoothed with a circular
    (vector) filter that handles the 359°→0° wrap."
  - Test w/o China: unit tests with the declination value; a dev override sets `declination_deg = −6.2` in
    Singapore and the human confirms the cone rotates about 6° anticlockwise. Field test: stand on a straight
    Singapore road whose OSM bearing is known, in each of 4 screen orientations; error must be ≤10°.

### HIGH

**H1. D-027's dwell-based Visit suggestion barely works with foreground-only location.**
- Missing: dwell needs continuous fixes, but the user pockets the phone and iOS stops
  geolocation when the screen locks or the app is hidden. As written, the builder will build a dwell detector that almost never
  fires. The real evidence available is: (a) the app-open fix vs the last fix before close; (b) photo
  EXIF GPS + time (D-026 already reads it); (c) foreground breadcrumbs.
- Proposed: LOC-20: "Visit suggestions are produced by a single evaluator over three evidence
  sources: foreground dwell, app-resume co-location (the last fix before hide and the first fix after resume are both within
  R of the same Place and ≥5 min apart), and photo EXIF within R. Default R = category radius
  (food/shop_gift 40 m, sight/event/lodging 80 m, hike/cycle 150 m, transport 100 m) +
  min(accuracy, 50 m). Foreground dwell needs ≥5 min, ≥3 fixes with accuracy ≤50 m, and median speed
  <1 m/s. At most one suggestion per Place per 12 h. None while speed >8 m/s (vehicle/HSR)."
- Test w/o China: replay fixtures (NDJSON fix traces) in Vitest covering a dwell, a pass-by at
  walking pace (must not suggest), a resume co-location, a jittery dwell, and an HSR pass.

**H2. No fix-quality model: no staleness states, accuracy tiers or outlier rejection.**
- Missing: what the blue dot, the distance list and the "you are in Area X" banner do when the
  fix is 4 min old, has ±800 m accuracy (Precise Location off / cell-only in the metro), or jumps
  across the river in an urban canyon (Xinjiekou).
- Proposed:
  - LOC-30: "Fix freshness states: `live` (age ≤10 s), `recent` (≤60 s), `stale` (≤10 min) and
    `last-known` (>10 min, shown with the age and source device). Each state has a distinct dot style that
    shows without relying on colour."
  - LOC-31: "Accuracy tiers: good ≤20 m, fair ≤65 m, poor ≤200 m, unusable >200 m. In the poor and unusable tiers:
    no heading cone, distances shown as '~' rounded to the nearest 50/100 m, no Area enter/exit events,
    and no dwell evidence."
  - LOC-32: "A fix is rejected as an outlier if it implies speed >70 m/s from the previous accepted fix
    and its accuracy is worse than the previous one. A gap >120 s resets the filter, so a metro exit
    3 km away is accepted."
  - LOC-33: "If the first 3 iOS fixes all report accuracy ≥1,000 m, show 'Precise Location may be off'
    with the Settings path (Settings › Privacy & Security › Location Services › Safari Websites)."
- Test w/o China: Playwright geolocation override with scripted accuracy/age sequences, plus visual
  snapshots of each state. Human: Singapore CBD (urban canyon) and an underground MRT ride.

**H3. iPad has a compass but no GPS; the spec says neither.**
- VERIFIED: Apple specs list GPS/GNSS for "Wi-Fi + Cellular models" only, but "Digital compass" for all models.
  The iPad will get Wi-Fi-positioning fixes (tens to hundreds of metres, only near known APs, quality in China
  UNVERIFIED) and a working compass. "Heading without a reliable position" is a UI state no one has designed.
- Proposed: LOC-40: "On a device whose fixes never reach accuracy ≤65 m within 60 s, location
  shows in one of three explicit modes: Wi-Fi estimate (with circle), 'iPhone's position · N min ago'
  (last-known fix synced from another Device, if the user chooses it, see Q2), or a manual 'I am here'
  pin. The source is always labelled; a synced or manual position never drives dwell suggestions."
- Test w/o China: run on the real iPad in Singapore. Confirm that the accuracy reported is honest (the circle contains the true position
  in ≥4 of 5 tries) and that the mode label appears.

**H4. Metro, underground and HSR states are unspecified.**
- Missing: no GPS underground (Nanjing metro is mostly underground). HSR at 300+ km/h gives sporadic fixes
  through metal carriages. The builder will either freeze the dot silently or draw straight breadcrumb lines
  through the city.
- Proposed: LOC-50: "When no accepted fix arrives for >60 s, the UI shows 'No GPS · last fix N
  min ago at <nearest station/street>'. It offers 'I'm at station…', a list of metro/HSR stations from the pack
  sorted by distance from the last fix; choosing one sets a manual fix (accuracy 150 m, source
  `manual_station`). Breadcrumb segments break on gaps >120 s and are never interpolated. While speed is
  >25 m/s, nearby lists switch to 'In transit' and suppress Visit suggestions."
- Test w/o China: fixture traces with a 4-min gap and a 3 km jump; an HSR trace at 83 m/s. Human: a
  Singapore MRT underground segment (Downtown/Thomson-East Coast lines).

**H5. Offline reverse geocoding ("which district / street / near which intersection am I") has no data source.**
- Missing: D-020 requires street, intersection and admin labels to be *rendered*, but nothing
  requires them to be *queryable*. MapLibre `queryRenderedFeatures`/`querySourceFeatures` only sees
  tiles currently loaded at the current zoom, so the answer would change when the user pans.
  Subdistrict (街道, admin_level 8) coverage in OSM China is UNVERIFIED.
- Proposed: LOC-60: "Each region pack ships (or the build derives) a reverse-geocode index: admin
  polygons (levels 4/5/6/8 where present) and named road centrelines. `whereAmI(fix)` returns
  zh+en admin chain, nearest named road within 40 m, and 'near X × Y' when two distinct named roads
  are within 50 m. It is independent of map viewport/zoom and returns in ≤50 ms on the reference phone.
  A level with no data is omitted, never guessed." Size counts toward D-050.
- Test w/o China: Vitest on a human-curated `fixtures/nanjing-eval/whereami.json` (≥30 points with
  expected district and road, labelled by the human from an independent source such as Amap web).
  Target: ≥90% correct district, ≥75% correct road.

**H6. "Facilities nearby" has no data source, no glossary term and no coverage expectation.**
- Missing: the user explicitly listed "facilities nearby". GLOSSARY has no term for it, and the Place category enum is
  closed. OSM coverage of toilets/convenience stores/pharmacies/ATMs in Nanjing is UNVERIFIED (I
  could not reach Overpass from the sandbox), and Protomaps' POI layer trades completeness for size.
- Proposed: LOC-70: "Add glossary term `Facility`: a read-only point from the region pack (not
  user-editable, not synced) with a closed enum `toilet | convenience | pharmacy | atm |
  metro_entrance | hospital | drinking_water | bike_rental`. The Readiness screen shows the count per
  category per region and a 'sparse' badge when a category has <20 entries in the pack. A Facility can be
  promoted to a Place."
- Test w/o China: the build script emits the coverage counts. Spike S-01 must report them for nanjing-eval before
  the user flies, so he can decide whether to ask an agent for supplementary lists (with a declared CRS).

**H7. The reference GCJ-02 conversion treats Singapore as "inside China".**
- VERIFIED: the widely copied `outOfChina` check returns "outside" only if lon <72.004 or >137.8347,
  or lat <0.8293 or >55.8271. Singapore (103.8, 1.3) is therefore "inside". The same is true of Hong Kong, Macau,
  Taiwan, Korea, Japan's Kyushu and much of Southeast Asia, where Amap/Google data is *not* offset.
- Why it matters: Singapore pre-flight fixtures that declare `gcj02` (e.g., pins copied from Amap in
  Singapore) will be shifted by hundreds of metres. Tests will "pass" against wrong expectations, and the
  calibration simulator (B1) will behave differently from China.
- Proposed: LOC-03: "`crs.ts` applies GCJ-02/BD-09 transforms only inside a mainland-China polygon
  (simplified, ≥ province-border fidelity, shipped as data). Outside it, a declared `gcj02`
  import is stored unchanged with a warning. Round-trip wgs→gcj→wgs error ≤1 m inside the polygon,
  checked against published test vectors."
- Test w/o China: pure unit tests.

### MEDIUM

**M1. Geolocation lifecycle and the iOS permission prompt are unspecified.**
LOC-80: "`watchPosition` (enableHighAccuracy: true, maximumAge: 0, timeout: 20 s; a timeout
does not stop the watch) runs only while `document.visibilityState === 'visible'`. It is cleared on hide and restarted on show.
On every launch, the last-known fix (with age) renders within 500 ms, before the first live fix. The first
geolocation request of an install happens only from a user tap. After that, auto-start happens only if a local
'granted-before' flag is set (the Permissions API is not trusted on iOS). The app counts permission prompts per
launch in a debug log so the human can report re-prompting." Test: Playwright for lifecycle; human for
prompt counts on the installed iOS PWA.

**M2. Breadcrumb sampling, storage shape and sync volume are unspecified.**
One Dexie row per fix at 1 Hz is about 30k rows/day across sync. LOC-90: "Record a sample when the
user has moved ≥max(10 m, accuracy) or 60 s has elapsed. Drop samples with accuracy >100 m. Store as
`TrackSegment` rows holding ≤300 samples (delta-encoded lng/lat/t/acc), closed on gap >120 s.
Target ≤150 KB per recorded hour. Recording requires a Screen Wake Lock and shows a persistent
'Recording · screen will stay on' bar; if the lock is refused, recording warns that the screen must stay on."
Wake Lock in Home Screen web apps works from iOS 18.4 (VERIFIED). Battery acceptance (human):
recording with the map visible for 60 min on iPhone costs ≤15 percentage points.

**M3. Distance, bearing and geometry semantics are undefined.**
LOC-100: "Distance = haversine on R = 6,371,008.8 m (error ≤0.5% vs Vincenty up to 300 km,
unit-tested). Bearing = initial great-circle bearing, true north. Distances to an Area are measured to its nearest
boundary (0 if inside). The UI labels all distances as straight-line ('as the crow flies'). Display rounding:
<100 m → 10 m steps, <1 km → 50 m, else 0.1 km, and never finer than the accuracy tier allows (LOC-31)."
Also: "Area geometry = GeoJSON Polygon with holes allowed, closed rings, no self-intersections
(rejected at import). Point-in-polygon is even-odd, and a point on the boundary counts as inside. When Areas are nested, the
'current Area' shown is the smallest one containing the fix."

**M4. Area enter/exit flaps in urban drift.**
LOC-110: "Enter = the fix is inside the polygon and its distance to the boundary is ≥min(accuracy, 30 m), or 2
consecutive inside fixes. Exit = 2 consecutive fixes outside by the same margin, or 60 s outside. Fewer than 1
enter/exit event per 5 min on the 'stationary on boundary' fixture."

**M5. Proximity ranking is undefined (what, how many, refresh rate).**
LOC-120: "The 'Nearby' list combines Places (all statuses except `skipped`), Facilities (filterable) and Areas
(containing or within 1 km). Default radius 1.5 km, max 30 items, sorted by distance and tie-broken by
status (`planned` > `idea` > `visited`). Re-rank only when moved ≥20 m or every 10 s. Ranking 5,000 Places
+ 20,000 Facilities completes in ≤50 ms on a mid-range Android (a Vitest benchmark with a 4× CPU throttle in
Playwright is the proxy)."

**M6. Cycling and compass reliability.**
Cycling is a trip item. Phones on handlebar mounts sit near steel and magnets (mount magnets
noted by Chrome's own docs: absolute readings "can be thrown off by nearby magnets"). The LOC-11 rule
(prefer GPS course when moving) covers this. Also add: "the compass cone shows a 'Calibrate: move phone in
figure-8' hint when accuracy is >25° or heading variance over 3 s is >30° while stationary."

**M7. Tilt handling.**
The magnetometer heading is ill-defined near vertical (phone held up to look at a street sign:
beta ≈ 90°). LOC-13: "Hide or freeze the compass cone when |beta| is between 75° and 105°, unless the source is GPS course."

### LOW

**L1. Altitude.** For hikes (Zijin Shan, about 450 m), `coords.altitude` may be null on some
platforms. State that altitude is stored if present but never required or displayed as authoritative.

**L2. Timezone coincidence hides bugs.** Singapore and China are both UTC+8, so D-002's "local
timezone at creation" is never exercised by the pre-flight. Add one fixture recorded at a different
offset.

**L3. Deep-link CRS claims (D-017) are UNVERIFIED** (the Amap `coordinate=wgs84` parameter, and the
iOS `dev=` parameter of the iosamap scheme). Add a pre-flight human task: open each generated link for one known
Nanjing landmark and compare the dropped pin with the landmark (works from Singapore, because the target app
renders Nanjing in GCJ-02 regardless of where the phone is).

---

## 2. QUESTIONS FOR THE USER

**Q1. Will you keep the app open with the screen on while walking or cycling?**
- Options: (a) Yes, often: breadcrumbs and live dwell detection are central, and the battery cost is accepted (≈10–15%/h,
  UNVERIFIED). (b) Occasionally: breadcrumbs are opt-in, and Visit suggestions rely mainly on app-resume and photo EXIF
  evidence. (c) Never: no breadcrumbs at all; Visits only by check-in and photo suggestions.
- Recommended default: (b).
- If wrong: with (a), the user gets thin Recap maps. With (c), the code is wasted, but there is no harm.

**Q2. What should the iPad show as "my location"?**
- Options: (a) Its own Wi-Fi estimate only, labelled. (b) The iPhone's last synced fix, labelled
  "iPhone · N min ago". This needs the iPhone to upload its last-known fix every ≤2 min while open,
  and connectivity on both devices. (c) Manual "I am here" only.
- Recommended default: (a) + (c), with (b) as a toggle that is off by default.
- If wrong: the iPad shows a confidently wrong dot in the hotel, or the user expects
  the iPhone to be mirrored and sees nothing.

**Q3. Heading UI: what does "device heading and orientation" mean to you?**
- Options: (a) A direction cone on the dot only, with the map always north-up. (b) A heading-up map rotation mode,
  as in Amap. (c) Both, plus a "bearing arrow to the selected Place" ("that pin is 240 m at 2 o'clock").
- Recommended default: (a) + the bearing arrow from (c). The bearing arrow is the most useful
  "relative position" feature, and it needs no rotation of CJK labels.
- If wrong: the user expected an Amap-style rotating map and finds the app disorienting at intersections.

**Q4. How is the GCJ-02 risk on the Android phone resolved?**
- Options: (a) Trust WGS-84; calibrate only if the dot looks wrong (B1 flow). (b) Mandatory
  calibration at the first landmark in Nanjing (about 2 min). (c) Tell us the exact Android make/model and ROM (Chinese ROM without Google
  services? Bought where?) so we can research it beforehand.
- Recommended default: (c) now, then (a) with a prominent "Dot looks offset?" button.
- If wrong: every Android-recorded Visit/Breadcrumb is off by hundreds of metres until noticed. It can be repaired only
  if LOC-01 raw storage exists.

**Q5. Facilities: which matter, and may agents supply them?**
- Options: (a) OSM-only, with a sparse badge. (b) OSM + agent-imported lists via Proposals (e.g., Grok Bot
  scraping Amap; CRS `gcj02` declared). (c) OSM + manual promotion only.
- Recommended default: (a). Run (b) only if S-01 coverage counts are low for toilets/convenience.
- If wrong: an empty "toilets nearby" list on day 1.

**Q6. Minimum OS versions.**
- Options: (a) Require iOS/iPadOS ≥18.4, the first version where Wake Lock works in Home Screen apps. (b) Support older
  versions, where breadcrumb recording just warns. (c) Ask: what iOS/iPadOS versions are the devices on today?
- Recommended default: (c), else (a).
- If wrong: recording silently stops when the screen auto-locks.

**Q7. Should Visits apply to Areas ("I hiked in Zijin Shan")?**
- Options: (a) Visits stay Place-only, per the glossary. (b) Allow `area_id` on Visit, with enter + ≥10 min
  inside as evidence. (c) Recap derives Area presence from breadcrumbs only.
- Recommended default: (b).
- If wrong: hikes and cycling routes are missing from the Recap.

---

## 3. CONTRADICTIONS / WEAK ASSUMPTIONS

1. **D-016 vs D-026 vs device fixes.** D-016 says "input without `crs` is rejected". D-026 consumes
   EXIF GPS with no CRS, and device geolocation has none either. Taken literally, the builder must reject the app's
   two most important coordinate sources. Fix: D-016 should name the device fix and EXIF as inputs whose CRS is
   the per-device `location_crs` (B1).
2. **D-016 "a single module owns all conversions" + the coarse `outOfChina` bbox** (H7). The single
   module will be correct by construction and wrong in Singapore.
3. **D-027 promises dwell suggestions** that foreground-only execution cannot realistically deliver
   (H1). D-027 also requires "screen on" for breadcrumbs but never mentions Wake Lock or the minimum iOS version.
4. **BRIEF §3 "Shall store: current location"** vs D-027 "records last-known location while open".
   It is not stated whether last-known location syncs across devices, which the iPad (Q2) needs.
5. **BRIEF §2 "iPad likely NO GPS chip"** is correct, but it is also assumed to mean "no location features". The iPad has a
   compass and Wi-Fi positioning (H3).
6. **D-020 requires admin/street/intersection names to be rendered**, while the user asked to "understand
   context cues". Rendering ≠ queryable (H5). The D-050 size budget does not account for a
   reverse-geocode or Facility index.
7. **GLOSSARY**: no `Facility`, `TrackSegment` or fix-`source` terms; Area is "Polygon" with holes and
   MultiPolygon undefined; "Agent (external) = ChatGPT… AGENT_TOKEN" is superseded by Dexie Cloud and
   Muse/Grok (BRIEF §4–5). The `transport` Place category overlaps a would-be `metro_entrance` Facility,
   so define which is which.
8. **`regions.json` schema (D-021)** lacks the fields location logic needs: `declination_deg`
   (+ model/epoch) and the reference-geocode index presence. A region-agnostic design means these must be
   data, not code constants.
9. **D-011 "desktop browsers are not acceptance targets"** is fine, but Playwright cannot emulate
   DeviceOrientation. A `HeadingSource`/`LocationSource` port with trace replay is therefore a hard architecture
   requirement. Without it, nothing in the heading path is testable in CI.
10. **BRIEF §2 "traffic exits outside the GFW" on roaming** is assumed to be true for location too. On
    hotel or Chinese Wi-Fi, Google network-location (Android fused provider) and A-GPS assistance
    may be unreachable, which means a slower time to first fix and worse indoor fixes. UNVERIFIED; plan for it via LOC-30
    states rather than assuming the roaming path.

---

## 4. VERIFIED vs UNVERIFIED

VERIFIED (sources fetched 2026-12-06 or computed):
- iPad Wi-Fi models: no GPS/GNSS; digital compass on all models (apple.com iPad 11 tech specs, "Location").
- Screen Wake Lock works in iOS/iPadOS Home Screen web apps from 18.4 (WebKit bug 254545, comment 65,
  2025-03-31). A suspected 26.1 regression was retracted by its reporter.
- The widely copied GCJ-02 `outOfChina` check uses the bbox lon 72.004–137.8347, lat 0.8293–55.8271, so it treats
  Singapore as inside (gist liulunet/4cb49272…).
- `deviceorientationabsolute` is described as relative to magnetic north (W3C public-geolocation,
  2024-01). Chrome: absolute readings use the magnetometer and "can be thrown off by nearby magnets"
  (developer.chrome.com, Chrome 50 post).
- iOS per-app "Precise Location" toggle; when it is off, the app receives an approximate location (Apple Personal Safety guide).
- Apple returns WGS-84 and offsets the map when rendering in China (Sinosplice 2014 update; consistent
  with Apple DTS in the brief).
- Declination (WMM2025 via pygeomag, epoch 2026.93): Nanjing −6.25°, Hangzhou −6.09°, Singapore +0.24°.

UNVERIFIED:
- Whether `webkitCompassHeading` is magnetic or true north. The 2011 Apple proposal said "from magnetic north", but
  current behaviour was not confirmed. LOC-10 is designed to work either way only if this is pinned down: add a human test
  (compare with the iOS Compass app set to "Use True North" off/on).
- Whether `webkitCompassHeading` already compensates for screen orientation.
- Android Chrome geolocation CRS in China, especially on Chinese ROMs without Google Play services.
- CRS of iPhone/Android camera EXIF GPS in China.
- OSM coverage in Nanjing of facilities, subdistrict boundaries, named roads and metro entrances (Overpass was
  blocked from the sandbox; S-01 must measure it).
- Wi-Fi positioning quality for an iPad in China, and whether Apple's location lookup is reachable on Chinese Wi-Fi.
- Battery figures (≈10–15%/h screen-on with GPS) are estimates.
- iOS standalone-PWA geolocation re-prompt frequency on current iOS versions.
- Amap/Baidu/Apple deep-link CRS parameters (D-017).
- Thresholds in this report (20/65/200 m tiers, 5-min dwell, category radii) are engineering
  proposals, not measured values. Tune them using Singapore field traces before travel.
