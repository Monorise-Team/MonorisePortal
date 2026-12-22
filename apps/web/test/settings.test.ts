import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import {
  SETTINGS_SECTIONS,
  isSettingsPathname,
  resolveSettingsSection,
  settingsHrefFor,
  visibleSettingsSections,
} from "../src/lib/settings";

describe("sekcje ustawień Portalu", () => {
  it("zaczynają się od Wyglądu, a sekcje całej firmy są ostatnie", () => {
    expect(SETTINGS_SECTIONS.map((section) => [section.label, section.href])).toEqual([
      ["Wygląd", "/settings"],
      ["Powiadomienia", "/settings/notifications"],
      ["Dni wolne", "/settings/days-off"],
      ["Miejsce na pliki", "/settings/storage"],
    ]);
    expect(settingsHrefFor("nieznana")).toBe("/settings");
  });

  it("pokazują „Miejsce na pliki” tylko osobom zarządzającym firmą", () => {
    expect(visibleSettingsSections(true).map((section) => section.id)).toContain("storage");
    expect(visibleSettingsSections(false).map((section) => section.id)).toEqual([
      "appearance",
      "notifications",
      "days-off",
    ]);
  });

  it("rozpoznaje sekcję ze ścieżki, a nieznana wraca do Wyglądu", () => {
    expect(resolveSettingsSection("/settings")).toBe("appearance");
    expect(resolveSettingsSection("/settings/notifications")).toBe("notifications");
    expect(resolveSettingsSection("/settings/days-off")).toBe("days-off");
    expect(resolveSettingsSection("/settings/storage")).toBe("storage");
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
