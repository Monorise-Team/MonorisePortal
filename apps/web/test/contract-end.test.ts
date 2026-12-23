import { describe, expect, it } from "vitest";
import { contractEndNotice } from "../src/lib/contract-end";

const deletionScheduledAt = "2027-01-22T09:15:00.000Z";
const before = Date.parse("2026-12-23T09:15:00.000Z");
const offboarding = { status: "OFFBOARDING", deletionScheduledAt } as const;

describe("pasek po końcu umowy (ADR-0120)", () => {
  it("pokazuje się tylko firmie z ustalonym terminem usunięcia danych", () => {
    expect(contractEndNotice({ status: "ACTIVE", deletionScheduledAt: null }, true, before)).toBeNull();
    expect(contractEndNotice({ status: "OFFBOARDING", deletionScheduledAt: null }, true, before)).toBeNull();
  });

  it("podaje wszystkim termin, a przejście do eksportu tylko właścicielowi", () => {
    expect(contractEndNotice(offboarding, true, before)).toEqual({
      title: "Umowa firmy się zakończyła",
      message: "Dane firmy usuniemy 22 stycznia 2027 10:15. Wcześniej pobierz ich komplet.",
      showExport: true,
    });
    expect(contractEndNotice(offboarding, false, before)).toEqual({
      title: "Umowa firmy się zakończyła",
      message: "Dane firmy usuniemy 22 stycznia 2027 10:15. Do tego czasu ich komplet może pobrać właściciel firmy.",
      showExport: false,
    });
  });

  it("po terminie mówi, że dane są usuwane, i nie proponuje eksportu", () => {
    expect(contractEndNotice(offboarding, true, Date.parse(deletionScheduledAt))).toEqual({
      title: "Umowa firmy się zakończyła",
      message: "Usuwamy dane firmy ze wszystkich aplikacji Monorise.",
      showExport: false,
    });
  });
});
