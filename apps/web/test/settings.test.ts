import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS_SECTION,
  SETTINGS_DAYS_OFF_PATH,
  SETTINGS_NOTIFICATIONS_PATH,
  SETTINGS_PATH,
  SETTINGS_SECTIONS,
  isSettingsPathname,
  resolveSettingsSection,
  settingsHrefFor,
} from "../src/lib/settings";

describe("sekcje ustawień Portalu", () => {
  it("ma trzy sekcje w ustalonej kolejności z wymaganymi etykietami, adresami, opisami i skrótami", () => {
    expect(SETTINGS_SECTIONS).toEqual([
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
    ]);
    expect(DEFAULT_SETTINGS_SECTION).toBe("appearance");
  });

  it("rozpoznaje nowe i stare adresy sekcji oraz wraca do Wyglądu dla nieznanych ścieżek", () => {
    expect(resolveSettingsSection("/settings")).toBe("appearance");
    expect(resolveSettingsSection("/settings/")).toBe("appearance");
    expect(resolveSettingsSection("/settings/notifications")).toBe("notifications");
    expect(resolveSettingsSection("/settings/notifications/")).toBe("notifications");
    expect(resolveSettingsSection("/settings/notifications?ok=notification-enabled")).toBe("notifications");
    expect(resolveSettingsSection("/notifications")).toBe("notifications");
    expect(resolveSettingsSection("/notifications?error=VALIDATION_FAILED")).toBe("notifications");
    expect(resolveSettingsSection("/settings/days-off")).toBe("days-off");
    expect(resolveSettingsSection("/settings/days-off?year=2027")).toBe("days-off");
    expect(resolveSettingsSection("/settings/unknown")).toBe("appearance");
    expect(resolveSettingsSection("/employees")).toBe("appearance");
    expect(resolveSettingsSection("")).toBe("appearance");
    expect(resolveSettingsSection(null)).toBe("appearance");
    expect(resolveSettingsSection(undefined)).toBe("appearance");
  });

  it("zwraca adres dla znanej sekcji oraz domyślny adres dla nieznanego identyfikatora", () => {
    expect(settingsHrefFor("appearance")).toBe("/settings");
    expect(settingsHrefFor("notifications")).toBe("/settings/notifications");
    expect(settingsHrefFor("days-off")).toBe("/settings/days-off");
    expect(settingsHrefFor("unknown")).toBe("/settings");
  });

  it("oznacza /settings i wszystkie podstrony jako aktywne ustawienia", () => {
    expect(isSettingsPathname("/settings")).toBe(true);
    expect(isSettingsPathname("/settings/")).toBe(true);
    expect(isSettingsPathname("/settings/notifications")).toBe(true);
    expect(isSettingsPathname("/settings/days-off")).toBe(true);
    expect(isSettingsPathname("/settings/days-off?year=2026")).toBe(true);
    expect(isSettingsPathname("/settings-other")).toBe(false);
    expect(isSettingsPathname("/employees")).toBe(false);
    expect(isSettingsPathname("/")).toBe(false);
  });
});
