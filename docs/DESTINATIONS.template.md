# DESTINATIONS.md — fill this in and save it as `docs/DESTINATIONS.md`

This is INPUT DATA from the human, not a rules document. The build agent uses
it to (a) derive region bounding boxes (D-021), (b) generate evaluation
fixtures, (c) generate the static `TripContext` that external agents read
(D-034). "UNKNOWN" is always an acceptable answer; never guess.

Rules for filling it in:
- Give names in Chinese and English where you have them.
- For every coordinate, state its source: `amap-link`, `wechat-location`,
  `apple-maps`, `google-maps`, `baidu`, `gps`, or `none`. If the source is
  `none`, give only an address and the builder will treat the place as
  address-only.
- Paste links as-is (page and image URLs). Do not attach photo files.

## 1. Trip basics
- Arrival (airport/station): UNKNOWN
- Cities: Nanjing; Hangzhou (HSR day trip). Others: UNKNOWN
- Devices and OS: iPhone (cellular) iOS ___; iPad (Wi-Fi only) iPadOS ___; Android make/model ___, OS ___, Chinese SIM? ___
- Email that will receive the Dexie Cloud code (must be reachable while roaming): ___

## 2. Fixed commitments
### Friend's wedding
- Venue name (zh / en):
- Address (zh / en):
- Coordinate + source:
- Date/time (optional):
- Notes (dress code, gift plans, who to call):

### Accommodation (one block per stay)
- Name (zh / en):
- Address (zh / en):
- Coordinate + source:
- Dates (optional):

### HSR Nanjing → Hangzhou
- Departure station (zh / en):
- Arrival station (zh / en):
- Date/time (optional):

## 3. Activities (one block each; leave out what you don't have)
### Hikes (candidate areas or trails)
- Name (zh / en):
- Trailhead coordinate + source:
- Rough length / ascent wanted:
- Link(s):

### Cycling (areas or routes)
- Name (zh / en):
- Start coordinate + source:
- Distance wanted:
- Link(s):

### Food (areas, dishes, or specific places)
- Name (zh / en):
- Address / coordinate + source:
- Link(s):

### Gift buying (what you want to buy, where you think you can)
- Item idea:
- Area or shop (zh / en):
- Link(s):

## 4. Outside the two cities
List anything outside Nanjing and Hangzhou that needs offline map coverage
(a hike in another town, a hometown wedding, etc.): ___

## 5. Preferences for external agents (what should Muse/Grok Bot know)
- Interests and pace:
- Dietary or accessibility constraints:
- Places or things to avoid / already have:
- Languages you read: ___
