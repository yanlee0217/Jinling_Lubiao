type Env = Record<string, string | undefined>;

const PAIRS: Array<[string, string]> = [
  ["APP_ORIGIN", "APP_ORIGIN_PROD"],
  ["API_ORIGIN", "API_ORIGIN_PROD"],
  ["DEXIE_CLOUD_URL_DEV", "DEXIE_CLOUD_URL_PROD"],
];
const CREDENTIALS = [/^DEXIE_CLOUD_KEY_PROD$/, /^DEXIE_CLOUD_EXPORT_KEY_PROD$/, /^AGENT_KEY_/, /^INBOX_KEY$/];

/** D-042: tests must never run against, or hold credentials for, production. */
export function assertNotProduction(env: Env): void {
  if (env.APP_ENV === "production") throw new Error("Refusing to run: APP_ENV is production (D-042)");
  for (const [live, prod] of PAIRS) {
    const a = env[live];
    if (a && env[prod] && a === env[prod]) {
      throw new Error(`Refusing to run: ${live} equals the production value ${prod} (D-042)`);
    }
  }
  for (const [name, value] of Object.entries(env)) {
    if (value && CREDENTIALS.some((re) => re.test(name))) {
      throw new Error(`Refusing to run: production credential ${name} is present in the environment (D-042)`);
    }
  }
}
