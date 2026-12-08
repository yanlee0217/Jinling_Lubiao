# Environment and credential setup

The repo is currently a spec pack and has no application code to define or
validate environment variable names yet. `.env.example` is the initial local
development contract; update it alongside the first code that consumes these
values.

## Local development

Copy `.env.example` to `.env` and set only non-secret development configuration:

| Variable | Where it comes from | Use |
|---|---|---|
| `APP_ENV` | Set to `development` locally | Runtime mode |
| `APP_ORIGIN` | Local server; production origin comes from the human-provisioned domain | App origin |
| `API_ORIGIN` | Local Worker address | Gateway API origin |
| `DEXIE_CLOUD_URL_DEV` | Human-created Dexie `dev` database | Dev sync configuration; non-secret |

Leave a value empty until its service/account exists. Do not put credentials in
`.env`; D-032 places secrets in CI or platform secret stores. Do not substitute
a production value to make local development work. The app must reject a test
configuration whose origin or Dexie target is production (D-042).

## GitHub Actions secrets and variables

Add these in the repository's GitHub Actions settings when the matching work
is provisioned. Production credentials stay in GitHub or the relevant platform
secret store and are never copied to `.env`, a developer machine, or the build
agent.

| Name | Storage | Needed for |
|---|---|---|
| `DEXIE_CLOUD_KEY_DEV` | GitHub Actions secret | CI tests against the dev database (PREBUILD H3) |
| `DEXIE_CLOUD_URL_DEV` | GitHub Actions variable | CI dev database target; it is configuration, not a secret |
| `APP_ORIGIN_PROD`, `API_ORIGIN_PROD` | Production deployment configuration | Human-provisioned production origins; do not pass to test jobs |
| `DEXIE_CLOUD_URL_PROD` | Production deployment configuration | Production database target; config only, not a credential; do not pass to test jobs |
| `DEXIE_CLOUD_EXPORT_KEY_PROD` | GitHub Actions secret with export-only access | Scheduled production backup, introduced at M7; keep the job disabled until then |
| `AGENT_KEY_MUSE`, `AGENT_KEY_GROKBOT`, `INBOX_KEY` | Cloudflare Worker secret store for the deployed environment | Gateway runtime (D-032); do not expose to build/test jobs |

Cloudflare deployment credentials and account identifiers are not specified
by the current normative docs. Provision the narrowest deployment credential
and add its name here when the Pages/Worker CI deployment mechanism is chosen;
do not guess or reuse a production data credential.

## Production

The production Dexie database URL may be deployment configuration, but its key
must stay in the platform's production secret store. Production Dexie,
gateway-agent, inbox and backup credentials are human-managed. The build agent
must not receive them (D-032, D-042, D-045). Production secrets are deliberately
not declared as local `.env` fields. Do not add `DEXIE_CLOUD_KEY_PROD` or any
production gateway key to local `.env` or CI jobs available to build/test code.
