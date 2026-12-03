import { describe, expect, it } from "vitest";
import {
  CALENDAR_DAY_KIND,
  DAYS_OFF_PATH,
  buildCreateDayOffAction,
  buildDaysOffHref,
  buildDeleteDayOffAction,
  formatCalendarDateLong,
  formatCalendarWeekday,
  formatWeekendHolidayHint,
  getCurrentCalendarYear,
  getSelectableCalendarYears,
  isCalendarDate,
  parseCalendarYear,
  resolveCalendarYear,
} from "../src/lib/calendar";
import { OK_MESSAGES, formatCoreErrorDetail } from "../src/lib/messages";

describe("kalendarz dni wolnych firmy", () => {
  it("wyznacza bieżący rok w strefie Europe/Warsaw i dostępne lata (bieżący + kolejny)", () => {
    // 31 grudnia 2026 23:30 UTC to już 1 stycznia 2027 00:30 w Warszawie
    expect(getCurrentCalendarYear(new Date("2026-12-31T23:30:00.000Z"))).toBe(2027);
    expect(getCurrentCalendarYear(new Date("2026-08-15T10:00:00.000Z"))).toBe(2026);
    expect(getSelectableCalendarYears(2026)).toEqual([2026, 2027]);
  });

  it("parsuje i wybiera rok kalendarzowy z parametru adresu", () => {
    expect(parseCalendarYear("2026")).toBe(2026);
    expect(parseCalendarYear(" 2027 ")).toBe(2027);
    expect(parseCalendarYear(2026)).toBe(2026);
    expect(parseCalendarYear("1999")).toBeNull();
    expect(parseCalendarYear("2101")).toBeNull();
    expect(parseCalendarYear("2026;drop")).toBeNull();
    expect(parseCalendarYear(undefined)).toBeNull();

    expect(resolveCalendarYear(undefined, 2026)).toBe(2026);
    expect(resolveCalendarYear("2026", 2026)).toBe(2026);
    expect(resolveCalendarYear("2027", 2026)).toBe(2027);
    expect(resolveCalendarYear("2025", 2026)).toBe(2026);
    expect(resolveCalendarYear("2028", 2026)).toBe(2026);
    expect(resolveCalendarYear("abc", 2026)).toBe(2026);
  });

  it("waliduje prawdziwe daty w formacie RRRR-MM-DD", () => {
    expect(isCalendarDate("2026-08-14")).toBe(true);
    expect(isCalendarDate("2024-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-29")).toBe(false);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("2026-13-01")).toBe(false);
    expect(isCalendarDate("14-08-2026")).toBe(false);
    expect(isCalendarDate("")).toBe(false);
  });

  it("formatuje polskie daty, dni tygodnia i podpowiedzi o świętach w sobotę", () => {
    expect(formatCalendarDateLong("2026-08-15")).toBe("15 sierpnia 2026");
    expect(formatCalendarDateLong("nie-data")).toBe("nie-data");
    expect(formatCalendarWeekday("2026-08-15")).toBe("sobota");
    expect(formatCalendarWeekday("2026-08-14")).toBe("piątek");
    expect(formatCalendarWeekday("nie-data")).toBe("");

    expect(
      formatWeekendHolidayHint({
        date: "2026-08-15",
        name: "Wniebowzięcie Najświętszej Maryi Panny",
      }),
    ).toBe("15 sierpnia 2026 wypada w sobotę — wyznacz dzień wolny (Wniebowzięcie Najświętszej Maryi Panny).");
  });

  it("buduje bezpieczne adresy strony i formularzy", () => {
    expect(buildDaysOffHref()).toBe(DAYS_OFF_PATH);
    expect(buildDaysOffHref("2027")).toBe("/settings/days-off?year=2027");
    expect(buildDaysOffHref(2026)).toBe("/settings/days-off?year=2026");
    expect(buildDaysOffHref("../evil")).toBe(DAYS_OFF_PATH);

    expect(buildCreateDayOffAction(2026)).toBe("/api/organization/days-off?year=2026");
    expect(buildDeleteDayOffAction("01936f4e-1000-7000-8000-000000000001", 2026)).toBe(
      "/api/organization/days-off/01936f4e-1000-7000-8000-000000000001/delete?year=2026",
    );
  });

  it("ma polskie etykiety rodzajów dni, komunikaty sukcesu i etykietę pola daty", () => {
    expect(CALENDAR_DAY_KIND.STATUTORY.label).toBe("święto ustawowe");
    expect(CALENDAR_DAY_KIND.COMPANY_DAY_OFF.label).toBe("dzień wolny firmy");
    expect(OK_MESSAGES["day-off-created"]).toBe("Dzień wolny firmy dodany.");
    expect(OK_MESSAGES["day-off-deleted"]).toBe("Dzień wolny firmy usunięty.");
    expect(
      formatCoreErrorDetail({
        message: "Błąd walidacji",
        details: [{ field: "date", message: "Nieprawidłowa data." }],
      }),
    ).toBe("Data: Nieprawidłowa data.");
  });
});
