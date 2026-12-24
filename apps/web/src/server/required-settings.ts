/** Bez tych ustawień panel na serwerze nie działa albo po cichu używa adresów lokalnych z `config.ts`. */
export const REQUIRED_SETTINGS = [
  "CORE_AUTH_URL",
  "CORE_API_URL",
  "PORTAL_APP_URL",
  "PORTAL_OAUTH_CLIENT_SECRET",
  "PORTAL_SESSION_SECRET",
  "KIVOTASKS_APP_URL",
] as const;

/** Nazwy (nigdy wartości) wymaganych ustawień, których brakuje na serwerze. Praca lokalna i testy ich nie wymagają. */
export function missingSettings(env: Record<string, string | undefined> = process.env): string[] {
  if (env.NODE_ENV !== "production") return [];
  return REQUIRED_SETTINGS.filter((name) => !env[name]?.trim());
}
