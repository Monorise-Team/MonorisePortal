import "server-only";
import { monoriseAppSwitchUrl, type MonoriseAppEnvironment } from "@monorise-team/config/apps";
import { productSlugs, type AppSwitcherApp, type AppSwitcherApps } from "@monorise-team/ui";
import { config } from "./config";

/** Adresy przejścia do pozostałych aplikacji osoby (klucz produktu z Core). */
export type AppLinks = Partial<Record<AppSwitcherApp, string>>;

/**
 * Środowisko adresów aplikacji według adresu Portalu. Stałych adresów podglądu jeszcze nie ma (ADR-0097),
 * więc poza lokalnym i produkcyjnym zwraca `null`.
 */
export function appEnvironment(appUrl: string = config.appUrl): MonoriseAppEnvironment | null {
  const { hostname } = new URL(appUrl);
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1") return "local";
  return hostname === "portal.monorise.studio" ? "production" : null;
}

/**
 * Adresy dla przełącznika aplikacji (ADR-0118). Każdy prowadzi przez logowanie aplikacji z `login_hint`, więc przy
 * kilku kontach w przeglądarce osoba zostaje na tym samym (ADR-0116). W nieznanym środowisku bez adresów,
 * więc przełącznik się nie pokazuje.
 */
export function appLinks(
  apps: AppSwitcherApps,
  email: string,
  environment: MonoriseAppEnvironment | null = appEnvironment(),
): AppLinks {
  if (!environment) return {};
  return Object.fromEntries(
    productSlugs
      .filter((slug) => apps.products.includes(slug))
      .map((slug) => [slug, monoriseAppSwitchUrl(slug, { environment, loginHint: email })] as const)
      .filter(([, href]) => href !== undefined),
  );
}
