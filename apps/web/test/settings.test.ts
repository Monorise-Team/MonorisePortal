import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { SETTINGS_SECTIONS, isSettingsPathname, resolveSettingsSection, settingsHrefFor } from "../src/lib/settings";

describe("sekcje ustawień Portalu", () => {
  it("zaczynają się od Wyglądu, a sekcja całej firmy jest ostatnia", () => {
    expect(SETTINGS_SECTIONS.map((section) => [section.label, section.href])).toEqual([
      ["Wygląd", "/settings"],
      ["Powiadomienia", "/settings/notifications"],
      ["Dni wolne", "/settings/days-off"],
    ]);
    expect(settingsHrefFor("nieznana")).toBe("/settings");
  });

  it("rozpoznaje sekcję ze ścieżki, a nieznana wraca do Wyglądu", () => {
    expect(resolveSettingsSection("/settings")).toBe("appearance");
    expect(resolveSettingsSection("/settings/notifications")).toBe("notifications");
    expect(resolveSettingsSection("/settings/days-off")).toBe("days-off");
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
