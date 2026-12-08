# TEST_PLAN.md — MVP

Policy: D-043. Test what can hurt; every test cites a `REQ-*`.

| Layer | Tool | Runs |
|---|---|---|
| Spec lint | `pnpm spec:lint` | every commit, CI |
| Unit and property | Vitest, fast-check | every commit |
| Integration | Vitest + fake-indexeddb | every commit |
| Oracle | Node scripts over decoded tiles (`fixtures/map-acceptance.json`) | at pack build |
| End to end | Playwright, Chromium and WebKit, at most about 12 flows, network blocked except localhost | CI on main and PRs |
| Prod guard | `scripts/guard-env.ts` | test setup |
| Human | batches listed in `docs/HUMAN_TASKS.md` | after M0, M2, M4, deploy, GATE |

Oracles are authored independently of the code under test (`docs/PREBUILD_ASSETS.md`): O1 `crs-vectors`, O2 `map-acceptance`, O4 `tracks`, O6 `declination`, O7 `pack-manifest.sample`. No coverage target, no snapshot tests, no screenshot tests of Chinese labels.

Known limits: the sandbox has no real GPS, compass, iOS or Chinese fonts, so permissions, compass, installed-app behaviour and storage persistence are human checks.
