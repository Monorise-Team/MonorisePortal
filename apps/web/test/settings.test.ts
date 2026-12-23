import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import {
  NO_SETTINGS_ACCESS,
  SETTINGS_SECTIONS,
  isSettingsPathname,
  resolveSettingsSection,
  settingsHrefFor,
  visibleSettingsSections,
  type SettingsAccess,
} from "../src/lib/settings";

describe("sekcje ustawień Portalu", () => {
  it("zaczynają się od Wyglądu, a sekcje całej firmy są ostatnie", () => {
    expect(SETTINGS_SECTIONS.map((section) => [section.label, section.href])).toEqual([
      ["Wygląd", "/settings"],
      ["Powiadomienia", "/settings/notifications"],
      ["Dni wolne", "/settings/days-off"],
      ["Miejsce na pliki", "/settings/storage"],
      ["Eksport danych", "/settings/data-export"],
      ["Dostęp serwisowy", "/settings/support-access"],
    ]);
    expect(settingsHrefFor("nieznana")).toBe("/settings");
  });

  it("pokazują „Miejsce na pliki” osobom zarządzającym firmą, a „Eksport danych” i „Dostęp serwisowy” tylko Ownerowi", () => {
    const ids = (access: Partial<SettingsAccess>) =>
      visibleSettingsSections({ ...NO_SETTINGS_ACCESS, ...access }).map((section) => section.id);
    const everyone = ["appearance", "notifications", "days-off"];
    expect(ids({})).toEqual(everyone);
    expect(ids({ storage: true })).toEqual([...everyone, "storage"]);
    expect(ids({ storage: true, dataExport: true })).toEqual([...everyone, "storage", "data-export"]);
    expect(ids({ supportAccess: true })).toEqual([...everyone, "support-access"]);
  });

  it("rozpoznaje sekcję ze ścieżki, a nieznana wraca do Wyglądu", () => {
    expect(resolveSettingsSection("/settings")).toBe("appearance");
    expect(resolveSettingsSection("/settings/notifications")).toBe("notifications");
    expect(resolveSettingsSection("/settings/days-off")).toBe("days-off");
    expect(resolveSettingsSection("/settings/storage")).toBe("storage");
    expect(resolveSettingsSection("/settings/data-export")).toBe("data-export");
    expect(resolveSettingsSection("/settings/support-access")).toBe("support-access");
    expect(resolveSettingsSection("/settings/nieznana")).toBe("appearance");
  });

  it("oznacza Ustawienia w pasku dla wszystkich sekcji i tylko dla nich", () => {
    expect(isSettingsPathname("/settings")).toBe(true);
    expect(isSettingsPathname("/settings/days-off")).toBe(true);
    expect(isSettingsPathname("/settings-inne")).toBe(false);
    expect(isSettingsPathname("/employees")).toBe(false);
  });

  it("stary adres powiadomień przekierowuje do Ustawień", async () => {
    expect(await nextConfig.redirects?.()).toContainEqual({
      source: "/notifications",
      destination: "/settings/notifications",
      permanent: false,
    });
  });
});
