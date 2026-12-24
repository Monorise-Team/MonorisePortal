import "server-only";
import { monoriseAppEnvironment, monoriseAppSwitchUrl, type MonoriseAppEnvironment } from "@monorise-team/config/apps";
import { productSlugs, type AppSwitcherApp, type AppSwitcherApps } from "@monorise-team/ui";
import { config } from "./config";

/** Adresy przejścia do pozostałych aplikacji osoby (klucz produktu z Core). */
export type AppLinks = Partial<Record<AppSwitcherApp, string>>;

/**
 * Adresy dla przełącznika aplikacji (ADR-0118). Każdy prowadzi przez logowanie aplikacji z `login_hint`, więc przy
 * kilku kontach w przeglądarce osoba zostaje na tym samym (ADR-0116). W nieznanym środowisku bez adresów,
 * więc przełącznik się nie pokazuje.
 */
export function appLinks(
  apps: AppSwitcherApps,
  email: string,
  environment: MonoriseAppEnvironment | null = monoriseAppEnvironment(config.appUrl),
): AppLinks {
  if (!environment) return {};
  return Object.fromEntries(
    productSlugs
      .filter((slug) => apps.products.includes(slug))
      .map((slug) => [slug, monoriseAppSwitchUrl(slug, { environment, loginHint: email })] as const)
      .filter(([, href]) => href !== undefined),
  );
}
