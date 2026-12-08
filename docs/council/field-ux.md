# Council report — Field scenarios, UX and China ground realities

Reviewer lens: walk the real trip (arrival, wedding, cycling, hiking, food,
HSR to Hangzhou, evening diary) on iPhone / iPad (Wi-Fi only) / Android.
Date: 2026-12-06. Sources for VERIFIED items are listed in section 4.

---

## 1. TOP FINDINGS (ranked)

### F-01 BLOCKER — The iPad (the natural evening-diary device) probably cannot sync during the trip
- **Missing:** D-014/D-031 say "reachability from inside China is NOT a
  requirement" because traffic exits via Singapore roaming. That is only true
  for the iPhone (and Android if it roams). The iPad is Wi-Fi only, so in
  China it sits on hotel/cafe Wi-Fi, which is inside the Great Firewall.
  Cloudflare's own docs say Pages "is not available in Mainland China"
  (context: the China Network product; general blocking of the global
  network is UNVERIFIED). Dexie Cloud reachability from China is UNVERIFIED (brief §6).
  Photos are taken on the iPhone and the diary is written in the evening, on
  the iPad. If the iPad can't sync, the main diary workflow fails without any error.
- **Why it matters here:** Wedding-night and post-hike diary entries with
  photos are the core "travel log" value. An iPad that silently shows
  yesterday's state looks like data loss.
- **Proposed requirement:** "The supported in-trip sync path for a Wi-Fi-only
  device is via the iPhone's Personal Hotspot (roaming egress). The Readiness
  and Sync status UI MUST show, per device, the last successful sync time and the
  last error class ('network unreachable' vs 'auth' vs 'server'). It MUST NOT
  show a generic spinner." Plus a HUMAN_TASKS item: "In China, day 1:
  verify iPad sync over hotel Wi-Fi AND over iPhone hotspot; record result."

### F-02 BLOCKER — Place import cannot handle how places will actually arrive
- **Missing:** D-016 rejects any import without a declared `crs`. In practice
  the wedding venue, the hotel and restaurant tips will arrive as (a) a WeChat
  location message from the friend, (b) an Amap/Dianping share link
  (`surl.amap.com/...`-style short URL), (c) a Chinese address string
  (`江苏省南京市秦淮区…路N号…酒店3楼宴会厅`), or (d) a screenshot. None of
  these is "a coordinate with a crs field". The user will not know what GCJ-02
  is when standing in a hotel lobby. The builder will probably build a JSON/GeoJSON
  importer and stop there.
- **Why it matters here:** The wedding venue is the single most important pin
  of the trip. If it can't be entered correctly in under a minute on a phone,
  the app fails on the day that matters most.
- **Proposed requirement:** "Manual Place creation MUST offer, in order:
  (1) long-press on map (WGS-84 by construction); (2) 'Paste from Amap/Dianping/
  WeChat' which sets `crs=gcj02` implicitly from the chosen source label, never
  from a free-form CRS picker; (3) 'Address only' which stores `address_zh`
  with no coordinate and status `needs_location`, shown in a list until placed
  by long-press. Short-link expansion (network) is optional enrichment per
  D-013." Every Place-creation path MUST be covered by a test that shows
  the resulting stored coordinate is WGS-84.

### F-03 HIGH — No "show to driver / show to local" card
- **Missing:** The app stores `name_zh`/address, but nothing says how they are
  displayed. Taxis (incl. Didi/Amap ride-hailing), hotel staff, bike-share
  questions, and "where is this restaurant" all happen by holding the phone
  up to a stranger.
- **Proposed requirement:** "Every Place detail view MUST offer a one-tap
  'Show in Chinese' full-screen card: `name_zh` and `address_zh` at a font size of
  ≥ 32 pt, black on white, screen kept awake (Screen Wake Lock where supported),
  rotatable to landscape. It must work fully offline. A 'Copy Chinese name' and a 'Copy Chinese address'
  button MUST be available, so the user can paste into Didi/Amap/Dianping search."
  Also: a pinned "Home base" Place (hotel) reachable from the map in ≤ 2 taps.

### F-04 HIGH — Time-bound items (wedding schedule, train departure) have no home
- **Missing:** Place has category `event` and status, but no time. The wedding
  has a gathering time, ceremony time and banquet time, and possibly two venues. The HSR
  ride has a train number, departure station, time, carriage and seat. The
  builder will either invent an Event entity or leave this to free-text notes,
  which gives no "today" view.
- **Proposed requirement:** "Place MAY carry optional `starts_at`/`ends_at`
  (ISO-8601 with offset). The app MUST show a 'Today' strip of timed Places for the
  current local day, ordered by time, with distance from the current location." Requires a
  DECISIONS change (new fields), so it needs the user's approval (see Q-03).

### F-05 HIGH — "Facilities nearby" depends on an optional POI index that may be silently dropped
- **Missing:** The user says location context ("facilities nearby", "pins
  nearby") is THE most important aspect. D-051 defaults to "omit the POI index
  if size does not fit, and log". On the trip, that means no toilet,
  convenience store, pharmacy or ATM lookup on a hike or after the banquet, with no
  warning in the app.
- **Proposed requirement:** "Each region pack MUST include a facilities layer
  (at minimum: toilets, convenience stores, pharmacies, ATMs/banks, metro
  entrances, HSR/rail stations, hospitals). If the layer is missing or empty for a
  region, the Readiness screen MUST show that as a failed check, not a log line."
  OSM completeness for these in Nanjing is UNVERIFIED, so spike S-01 should
  count features per class inside `nanjing-eval`.

### F-06 HIGH — Location trust UI: accuracy, age and source are unspecified
- **Missing:** Real failure moments: underground on Nanjing Metro (no GPS, stale
  fix), Xinjiekou high-rise canyon drift (100 m+), HSR at 300 km/h,
  the iPad with Wi-Fi-only positioning (VERIFIED: Wi-Fi iPads have no GPS/GNSS),
  and Android of unknown make (possibly no Google services, unknown datum).
  The spec says "location is the most important aspect", but nothing
  defines what the user sees when location is bad.
- **Proposed requirement:** "The location marker MUST render an accuracy
  circle from `coords.accuracy`. It MUST be visually 'stale' (greyed, with
  'N min ago') when the fix is older than 60 s. 'Check in here' MUST show
  the accuracy and require confirmation when accuracy is worse than 50 m.
  Distances to Places MUST be shown as approximate ('~') when accuracy is worse than 50 m."
  Thresholds are defaults and must live in one config module.

### F-07 HIGH — Dwell-based Visit suggestions will misfire on this trip
- **Missing:** D-027 allows "a suggested prompt when the user dwells near a
  Place", but defines no radius, duration, accuracy gate or speed gate. Scenarios that
  would generate false prompts: sitting in an HSR train stopped at a station;
  stuck in traffic beside a pinned restaurant; a 4-hour banquet (one prompt is
  correct, repeated prompts are not); urban-canyon jitter.
- **Proposed requirement:** "A dwell suggestion fires at most once per Place
  per local day, only if ≥ 3 fixes with accuracy ≤ 50 m fall within 75 m of the
  Place over ≥ 5 min, and the median speed is < 2 m/s." Fixture-tested with a
  synthetic track that includes a train-stop scenario.

### F-08 HIGH — Photo GPS from the web file picker is not reliable
- **Missing:** D-026 assumes EXIF GPS is available to "offer as the place
  suggestion". WebKit bug 207088 records iOS Safari stripping location from
  photo-library uploads. An Apple engineer said the iOS 17 picker would
  "give the user an option to include location data". A reporter later said photos
  taken through the camera option in the file input still lost metadata. Android
  photo-picker behaviour is UNVERIFIED.
  The defaults of the iOS picker today are UNVERIFIED. The builder will build
  the EXIF path, test it on desktop, and it will pass there.
- **Proposed requirement:** "If a picked image has no EXIF GPS, the app MUST
  fall back to: the nearest Visit/Breadcrumb within ±15 min of the EXIF
  timestamp, then the current location, then 'no location'. The UI MUST show which
  source was used. EXIF GPS from an iPhone camera is treated as WGS-84." Plus a HUMAN_TASKS
  device check: "Pick 3 library photos on iPhone, iPad and Android; record
  whether GPS survived and which picker 'Options' setting was needed."

### F-09 HIGH — Region packs may not cover where he actually goes
- **Missing:** `nanjing-eval` = "Nanjing urban area", and `corridor-eval` = Hangzhou urban plus the
  corridor at low zoom. Typical hikes are at the urban edge or outside it: Zijinshan
  (紫金山), Qixiashan (栖霞山, ~20 km NE), Niushoushan (牛首山, south), Laoshan
  (老山, across the Yangtze). In Hangzhou: the West Lake hills / Jiuxi.
  Chinese weddings are also often in the couple's hometown, which may not be Nanjing. Trails
  (`highway=path/footway/track`) only appear at high zoom. If any of these
  falls outside a high-zoom bbox, the map is blank exactly where he has no signal.
- **Proposed requirement:** "regions.json MUST let one region have several
  high-zoom sub-bboxes. The Readiness screen MUST warn when any Place with
  category `hike`, `event` or `lodging` lies outside every downloaded pack's
  high-zoom bbox." The user must confirm the actual locations (Q-01).

### F-10 MEDIUM — Deep-link hand-off from a standalone PWA is untested territory
- **Missing:** D-017 specifies Amap/Baidu/Apple links. Not specified:
  (a) iOS standalone PWAs may open `https://uri.amap.com/...` in an in-app
  browser sheet instead of the Amap app. Custom schemes (`iosamap://`,
  `androidamap://`, `baidumap://`) behave differently. (UNVERIFIED; must be tested on a device.)
  (b) What Apple Maps does with a WGS-84 `ll=` in China (MapKit is
  GCJ-02 in China; whether the URL handler converts is UNVERIFIED).
  (c) Amap now has an English UI and many services work without login
  (VERIFIED, Shanghai gov 2026), so handing off is realistic, but links
  should pass `name` too, so the user can visually confirm the target.
- **Proposed requirement:** "Each 'Open in…' link MUST include the Place's
  `name_zh` as the label. A 'Copy coordinates (GCJ-02 for Amap)' fallback MUST
  exist." HUMAN_TASKS: "On day 1 in China, open one known landmark
  (e.g. 南京南站) in each target app from the installed PWA. Record whether the
  pin lands within 30 m." This first-day calibration is the only real test of
  the whole `crs.ts` chain, because GCJ-02 can't be observed from Singapore.

### F-11 MEDIUM — Field ergonomics (cold, rain, gloves, one hand, sun) unspecified
- **Missing:** December in Nanjing is cold and damp (typical highs around
  8–10 °C; UNVERIFIED). Cycling means one hand or a mounted phone. Rain on
  the screen causes ghost taps. Bright winter sun is a problem on matte-free screens.
- **Proposed requirement:** "Primary field actions (locate me, check in,
  add photo, Show in Chinese, Open in…) MUST be reachable in the bottom 40% of
  a portrait phone screen with ≥ 48 px targets. Check-in and delete MUST be
  undoable for 10 s via a toast instead of a confirm dialog. The map MUST offer
  north-up and heading-up modes; heading-up is off by default."
  A high-contrast map style is recommended (see Q-06).

### F-12 MEDIUM — Battery budget during long days is undefined
- **Missing:** On the wedding day, the iPhone runs WeChat, Alipay, the camera and Didi for 14+ hours.
  For hiking, the phone is the only map. Optional breadcrumbs "with
  screen on" (D-027) plus `watchPosition` plus WebGL map rendering drain
  the battery fast. iOS exposes no Battery Status API to the web.
- **Proposed requirement:** "`watchPosition` runs only while the map is
  visible. Breadcrumb recording uses a sampling interval set by the user (default
  30 s) and shows a persistent 'Recording' banner with elapsed time. The app
  MUST NOT request a wake lock except on the 'Show in Chinese' card or when
  breadcrumb recording is on."

### F-13 MEDIUM — "Day" boundary at midnight splits wedding night and late diary sessions
- **Missing:** D-002 derives days from local timestamps. Banquets and
  post-wedding drinks run past midnight, and diary writing happens at 00:30. Recap
  would put them on the next day.
- **Proposed requirement:** "A trip day runs from 04:00 to 03:59 local time
  (a single config constant). Recap and 'What's new' group by trip day." (Note:
  SG and CN are both UTC+8, so timezone drift is not an issue. This should be stated so
  the builder does not add timezone UI.)

### F-14 MEDIUM — Pinyin/English secondary labels: source unspecified
- **Missing:** D-019 says "Pinyin may be shown as a secondary line when
  available". OSM `name:zh-Latn-pinyin`/`name:en` coverage in Nanjing is
  UNVERIFIED. Generating pinyin from hanzi needs a library (a new dependency)
  and gets polyphones wrong (e.g. 长/行/重). The user does not type
  Chinese easily, so offline search by pinyin/English matters for his own
  Places too.
- **Proposed requirement:** "Secondary labels use OSM `name:en`, then the OSM pinyin
  tag, otherwise nothing. Machine-generated pinyin is used only for the search index,
  never as a displayed label." Place search MUST match `name_zh`,
  `name_en`, and toneless pinyin.

### F-15 LOW — Photos of other people synced to a third-party cloud and readable by agents
- **Missing:** Wedding photos of guests go to Dexie Cloud, and agents can "read
  everything" via the API. The user says "nothing important is stored", but these are
  other people's faces.
- **Proposed requirement:** "Notes and Assets carry an `agent_visible`
  boolean (default true). The agent read API excludes items where it is false."
  Optional; see Q-07.

### F-16 LOW — Emergency/essentials card absent
- **Proposed requirement:** "A fixed, offline 'Essentials' view shows:
  110 police / 120 ambulance / 119 fire, the Home base Place in Chinese, and the
  user-editable Markdown note pinned as 'Essentials'." This is content plus one
  route, not a feature. It matters when hiking alone with a low battery.

---

## 2. QUESTIONS FOR THE USER

**Q-01 Where exactly are the wedding, the hikes and the hotel(s)?**
Options: (a) all inside Nanjing city plus Hangzhou city; (b) wedding or a hike in
another town (hometown wedding, Huangshan, Moganshan…); (c) unknown yet.
Default: (c). Build multi-bbox regions (F-09) and add the Readiness warning for
out-of-pack Places. If wrong: the map is blank at the wedding venue or on the trail.

**Q-02 What is each device's role?**
Options: (a) iPhone = field, iPad = evening diary via iPhone hotspot,
Android = backup; (b) Android = bike-mounted map (maybe with a local China SIM),
iPhone = payments/photos; (c) iPad stays at the hotel and is not synced in-trip.
Default: (a). If wrong: if Android has a Chinese SIM, its traffic is inside
the GFW, so sync and deep links behave differently, and its location datum may differ
(Huawei/Xiaomi without Google services: UNVERIFIED). Also: what make is the Android phone?

**Q-03 May we add time fields to Place (F-04), or keep schedules in Notes?**
Options: (a) `starts_at`/`ends_at` on Place plus a 'Today' strip; (b) a separate
Event entity; (c) free-text Notes only.
Default: (a). It is the smallest change. If wrong: a separate entity later
means migrating data mid-trip.

**Q-04 How will the wedding venue / restaurant tips reach you?**
Options: (a) WeChat location messages; (b) Amap/Dianping links; (c) Chinese
address text or screenshots.
Default: support all three per F-02. If WeChat location is dominant, accept
that the user re-pins by long-press while looking at WeChat's map (no API exists
to extract it; UNVERIFIED), and design for a fast split-screen-free workflow.

**Q-05 Acceptable roaming-data use for photo sync?**
Options: (a) photos sync whenever online; (b) photos sync only on user tap
("Sync photos now"); (c) metadata auto, photos manual over 50 MB queued.
Default: (c). Web apps on iOS cannot detect Wi-Fi vs cellular. If wrong:
the Singapore roaming quota is exhausted mid-trip, or the iPad never gets the photos.

**Q-06 Map style for the field: one style, or a day plus high-contrast style?**
Options: (a) one light style; (b) light plus high-contrast (bold roads/labels
for sun and cycling); (c) light plus dark.
Default: (b). If wrong: unreadable map in sun, or wasted effort on a dark mode.

**Q-07 Should agents see wedding photos/notes?**
Options: (a) everything visible; (b) per-item `agent_visible` flag; (c) assets
never exposed to agents.
Default: (a) plus the flag in the data model but hidden in the UI (cheap to add now,
costly later). If wrong: friends' photos reach third-party agent clouds.

**Q-08 Dexie Cloud email-OTP login and session expiry during the trip.**
Options: (a) log in on all devices before flying and confirm the session lasts
≥ trip length; (b) also keep the email account reachable via roaming; (c)
accept that sync stops if a session expires.
Default: (a)+(b). If wrong: an expired session needs an OTP email that can't be
fetched on hotel Wi-Fi (e.g. Gmail behind the GFW). Session lifetime is UNVERIFIED.

---

## 3. CONTRADICTIONS / WEAK ASSUMPTIONS

1. **"No login" (D-001, brief §2) vs Dexie Cloud email-OTP per device
   (brief §6).** The user sees a login step on every device. This must be restated
   as "one-time device enrolment" in DECISIONS, or it will violate D-001.
2. **D-014/D-031 "China reachability not required" vs the Wi-Fi-only iPad**
   (F-01). This assumption holds only for roaming SIM devices.
3. **D-016 "reject input without crs" vs real input sources** (F-02). Correct
   for the Agent API. Wrong as UX for a human pasting a venue.
4. **D-051 optional POI index vs "location context is most important"**
   (F-05). An optional default contradicts the user's top priority.
5. **D-026 EXIF GPS assumed available** (F-08). The web file picker on iOS has
   documented stripping behaviour.
6. **D-027 dwell suggestions without parameters** (F-07). The builder will invent
   thresholds, and a train/traffic false positive is likely.
7. **D-021 "nanjing-eval = Nanjing urban area" plus the corridor "at low zoom"**:
   Hangzhou needs urban high zoom (stated), but trails/hills on both ends need
   high zoom outside "urban". The word "urban" will be read literally.
8. **D-004 excludes translation**, but showing Chinese to locals (F-03) is
   not translation. This should be stated, so the builder doesn't skip it as out of scope.
9. **D-032/D-034 still mention ChatGPT/Workers** while the brief says they are superseded
   and "Raw ChatGPT is NOT the assumed agent". GLOSSARY "Agent (external)" also
   says ChatGPT. This should be fixed in the same rewrite.
10. **Brief §2 "iPad likely NO GPS" is now VERIFIED** (Apple specs: Wi-Fi
    models have compass, Wi-Fi and iBeacon; GPS/GNSS only on Wi-Fi + Cellular). The iPad
    still has a digital compass, so heading works but position is Wi-Fi-based only.
    Apple's Wi-Fi positioning quality in mainland China is UNVERIFIED.
11. **Category enum lacks a "facility"/"essentials" class and an
    "address-only" status.** F-02 needs `needs_location` (or equivalent) and
    the closed enum forbids inventing it.
12. **HSR specifics not modelled at all.** Nanjing has two relevant
    stations (南京南站 Nanjing South, the HSR hub; 南京站 Nanjing Station).
    Hangzhou has several (杭州东/杭州西/杭州/杭州南, from memory, UNVERIFIED as a
    complete list). Going to the wrong station is the classic failure. The
    `transport` Place plus F-04 time fields plus F-03 "Show in Chinese" covers
    it, but only if station Places are pinned from the station name in Chinese,
    which argues for the D-051 index containing stations (it does per Protomaps
    station POIs, brief §6).

---

## 4. VERIFIED vs UNVERIFIED

VERIFIED (source checked 2026-12-06):
- Wi-Fi iPad: Location = digital compass, Wi-Fi, iBeacon. GPS/GNSS only on
  Wi-Fi + Cellular models (apple.com iPad specs page).
- iOS Safari photo upload stripped location EXIF (WebKit bug 207088). Status
  "CONFIGURATION CHANGED". Apple engineer: the iOS 17 picker gives the user an
  option to include location. A later reporter: camera-captured photos via the
  input lost metadata, while roll-selected ones kept it.
- Cloudflare docs: "Pages is not available in Mainland China due to pages.dev
  certificate not residing within Mainland China" (China Network FAQ). Whether
  the global `*.pages.dev` is blocked for ordinary mainland users is not stated
  there.
- Amap has an English (and other languages) interface for international
  visitors, and its main services can be used without logging in (Shanghai
  municipal government site, 2026-07).
- Shared bikes: foreigners can unlock by scanning the QR code via WeChat,
  Alipay or other apps (National Immigration Administration, en.nia.gov.cn).
- Nanjing South Station: No. 98 Yulan Road, Yuhuatai District, high-speed hub.
  Nanjing Station: No. 111 Longpan Road. Foreigners can book on 12306 with
  passport details. The ticket machines there accepted only Chinese ID cards, so
  passport holders used the manual window (Nanjing gov page dated 2024-05; may be
  outdated, since e-tickets are now common).

UNVERIFIED (needs research or a device test):
- Whether Dexie Cloud and `*.pages.dev` are reachable from mainland hotel Wi-Fi.
- Current iOS file-picker default for location inclusion; Android Chrome
  photo picker GPS handling.
- Standalone-PWA behaviour of `uri.amap.com` vs `iosamap://` links;
  Apple Maps URL datum handling in China.
- Android browser location datum in China (especially non-GMS phones).
- Apple Wi-Fi positioning quality for the iPad in mainland China.
- OSM completeness in Nanjing/Hangzhou for toilets/ATMs/pharmacies, trails,
  pinyin/English names.
- Whether WeChat location messages can be exported as coordinates.
- Dexie Cloud session lifetime and re-auth flow.
- Nanjing December climate figures; Hangzhou station list completeness.
- Current passport handling at HSR automatic gates (reports of passport-capable
  gates exist but were not checked).

Sources:
- [WebKit Bug 207088](https://bugs.webkit.org/show_bug.cgi?id=207088)
- [Apple iPad technical specifications](https://www.apple.com/ug/ipad-11/specs/)
- [Cloudflare China Network FAQ](https://developers.cloudflare.com/china-network/faq/)
- [Shanghai gov — Digital map services for international visitors (2026)](https://english.shanghai.gov.cn/en-EasyShanghai/20260713/379bcea6e1bd4defaa7db2451d68d3dd.html)
- [NIA — Can foreigners use shared bikes?](https://en.nia.gov.cn/n147428/n147498/n147770/n147875/c158905/content.html)
- [Nanjing gov — Railway transportation](https://english.nanjing.gov.cn/LivinginNanjing/Transportation/202405/t20240508_4661013.html)
