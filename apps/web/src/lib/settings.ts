import { DAYS_OFF_PATH } from "./calendar";

export const SETTINGS_PATH = "/settings";
export const SETTINGS_NOTIFICATIONS_PATH = "/settings/notifications";
export const SETTINGS_STORAGE_PATH = "/settings/storage";
export const SETTINGS_DATA_EXPORT_PATH = "/settings/data-export";
export const SETTINGS_SUPPORT_ACCESS_PATH = "/settings/support-access";

/**
 * „Dostęp serwisowy” wejdzie do menu, gdy operator Monorise będzie mógł z niego skorzystać (ADR-0119).
 * Do tego czasu strona działa tylko pod swoim adresem, na przykład z e-maila.
 */
export const SUPPORT_ACCESS_IN_MENU: boolean = false;

export type SettingsSectionId =
  "appearance" | "notifications" | "days-off" | "storage" | "data-export" | "support-access";

export const DEFAULT_SETTINGS_SECTION: SettingsSectionId = "appearance";

export interface SettingsSectionMeta {
  id: SettingsSectionId;
  href: string;
  label: string;
  description: string;
  shortcut: string;
}

export const SETTINGS_SECTIONS: readonly SettingsSectionMeta[] = [
  {
    id: "appearance",
    href: SETTINGS_PATH,
    label: "Wygląd",
    description: "Tylko dla Ciebie, w tej przeglądarce. Zmiany działają od razu.",
    shortcut: "g w",
  },
  {
    id: "notifications",
    href: SETTINGS_NOTIFICATIONS_PATH,
    label: "Powiadomienia",
    description:
      "Tylko dla Ciebie w tej firmie. Wybierz, które wiadomości e-mail z aplikacji Monorise chcesz dostawać.",
    shortcut: "g n",
  },
  {
    id: "days-off",
    href: DAYS_OFF_PATH,
    label: "Dni wolne",
    description:
      "Dla całej firmy. Święta ustawowe i dni wolne wyznaczone przez firmę, które obowiązują we wszystkich aplikacjach Monorise.",
    shortcut: "g k",
  },
  {
    id: "storage",
    href: SETTINGS_STORAGE_PATH,
    label: "Miejsce na pliki",
    description: "Dla całej firmy. Jedna wspólna pula na pliki ze wszystkich aplikacji Monorise.",
    shortcut: "g m",
  },
  {
    id: "data-export",
    href: SETTINGS_DATA_EXPORT_PATH,
    label: "Eksport danych",
    description: "Dla całej firmy, tylko dla właściciela. Wszystkie dane firmy ze wszystkich aplikacji Monorise.",
    shortcut: "g e",
  },
  {
    id: "support-access",
    href: SETTINGS_SUPPORT_ACCESS_PATH,
    label: "Dostęp serwisowy",
    description: "Dla całej firmy, tylko dla właściciela. Czasowy wgląd zespołu Monorise, gdy potrzebujesz pomocy.",
    shortcut: "g h",
  },
];

/** Dostęp osoby do sekcji całej firmy; o samych danych i tak decyduje Core. */
export interface SettingsAccess {
  /** „Miejsce na pliki”: Owner i osoby zarządzające firmą. */
  readonly storage: boolean;
  /** „Eksport danych”: tylko Owner. */
  readonly dataExport: boolean;
  /** „Dostęp serwisowy”: tylko Owner. */
  readonly supportAccess: boolean;
}

export const NO_SETTINGS_ACCESS: SettingsAccess = { storage: false, dataExport: false, supportAccess: false };

/** Sekcje widoczne dla osoby. */
export function visibleSettingsSections(access: SettingsAccess): readonly SettingsSectionMeta[] {
  return SETTINGS_SECTIONS.filter((section) => {
    if (section.id === "storage") return access.storage;
    if (section.id === "data-export") return access.dataExport;
    if (section.id === "support-access") return access.supportAccess;
    return true;
  });
}

export function settingsHrefFor(id: string): string {
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.href ?? SETTINGS_PATH;
}

/** Sekcja „Ustawień” dla ścieżki z `usePathname()`; nieznana ścieżka to „Wygląd”. */
export function resolveSettingsSection(pathname: string): SettingsSectionId {
  return (
    SETTINGS_SECTIONS.find((section) => section.href !== SETTINGS_PATH && pathname.startsWith(section.href))?.id ??
    DEFAULT_SETTINGS_SECTION
  );
}

export function isSettingsPathname(pathname: string): boolean {
  return pathname === SETTINGS_PATH || pathname.startsWith(`${SETTINGS_PATH}/`);
}
