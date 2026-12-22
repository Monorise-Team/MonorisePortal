import { DAYS_OFF_PATH } from "./calendar";

export const SETTINGS_PATH = "/settings";
export const SETTINGS_NOTIFICATIONS_PATH = "/settings/notifications";
export const SETTINGS_STORAGE_PATH = "/settings/storage";

export type SettingsSectionId = "appearance" | "notifications" | "days-off" | "storage";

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
];

/** Sekcje widoczne dla osoby: „Miejsce na pliki” tylko dla Ownera i osób zarządzających firmą (decyduje Core). */
export function visibleSettingsSections(canSeeStorage: boolean): readonly SettingsSectionMeta[] {
  return canSeeStorage ? SETTINGS_SECTIONS : SETTINGS_SECTIONS.filter((section) => section.id !== "storage");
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
