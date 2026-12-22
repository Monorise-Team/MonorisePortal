export const SETTINGS_PATH = "/settings";
export const SETTINGS_NOTIFICATIONS_PATH = "/settings/notifications";
export const SETTINGS_DAYS_OFF_PATH = "/settings/days-off";

export type SettingsSectionId = "appearance" | "notifications" | "days-off";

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
    href: SETTINGS_DAYS_OFF_PATH,
    label: "Dni wolne",
    description: "Dla całej firmy. Święta ustawowe i dni wolne wyznaczone przez firmę.",
    shortcut: "g k",
  },
];

export function settingsHrefFor(id: string): string {
  return SETTINGS_SECTIONS.find((section) => section.id === id)?.href ?? SETTINGS_PATH;
}

function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery;
}

export function resolveSettingsSection(pathname: string | null | undefined): SettingsSectionId {
  if (!pathname) return DEFAULT_SETTINGS_SECTION;
  const normalized = normalizePathname(pathname);
  if (
    normalized === SETTINGS_NOTIFICATIONS_PATH ||
    normalized.startsWith(`${SETTINGS_NOTIFICATIONS_PATH}/`) ||
    normalized === "/notifications" ||
    normalized.startsWith("/notifications/")
  ) {
    return "notifications";
  }
  if (normalized === SETTINGS_DAYS_OFF_PATH || normalized.startsWith(`${SETTINGS_DAYS_OFF_PATH}/`)) {
    return "days-off";
  }
  return DEFAULT_SETTINGS_SECTION;
}

export function isSettingsPathname(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return normalized === SETTINGS_PATH || normalized.startsWith(`${SETTINGS_PATH}/`);
}
