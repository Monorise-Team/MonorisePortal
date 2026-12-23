import { describe, expect, it } from "vitest";
import {
  DEFAULT_SUPPORT_ACCESS_HOURS,
  SUPPORT_ACCESS_DURATIONS,
  formatSupportAccessTime,
  supportAccessAuthor,
  supportAccessProducts,
  supportableProducts,
} from "../src/lib/support-access";

const now = Date.parse("2026-12-23T10:00:00.000Z");
const entitlement = (product: string, overrides: Partial<Parameters<typeof supportableProducts>[0][number]> = {}) => ({
  product,
  status: "ACTIVE" as const,
  startsAt: "2026-12-01T00:00:00.000Z",
  endsAt: null,
  ...overrides,
});

describe("dostęp serwisowy (ADR-0119)", () => {
  it("pokazuje do wyboru tylko aplikacje działające teraz, każdą raz", () => {
    expect(
      supportableProducts(
        [
          entitlement("timotime"),
          entitlement("timotime"),
          entitlement("kivotasks", { endsAt: "2026-12-24T00:00:00.000Z" }),
          entitlement("hirahr", { endsAt: "2026-12-23T10:00:00.000Z" }),
          entitlement("fynrafinance", { status: "SUSPENDED" }),
          entitlement("avenmail", { startsAt: "2027-01-01T00:00:00.000Z" }),
        ],
        now,
      ),
    ).toEqual(["kivotasks", "timotime"]);
  });

  it("ma na liście domyślne 2 dni i tylko czasy, które przyjmie Core", () => {
    const hours = SUPPORT_ACCESS_DURATIONS.map((duration) => duration.hours);
    expect(hours).toContain(DEFAULT_SUPPORT_ACCESS_HOURS);
    expect(hours.every((value) => Number.isInteger(value) && value >= 1 && value <= 168)).toBe(true);
  });

  it("opisuje aplikacje, termin i osobę", () => {
    const products = [
      { key: "kivotasks", name: "KivoTasks" },
      { key: "timotime", name: "TimoTime" },
    ];
    expect(supportAccessProducts({ products })).toBe("KivoTasks i TimoTime");
    expect(formatSupportAccessTime("2026-12-25T17:00:00.000Z")).toBe("25 grudnia 2026 18:00");
    const accountId = "01936f4e-1000-7000-8000-000000000001";
    expect(supportAccessAuthor({ grantedBy: { accountId, name: "Anna Nowak" } })).toBe("Anna Nowak");
    expect(supportAccessAuthor({ grantedBy: { accountId, name: null } })).toBe("Osoba spoza firmy");
    expect(supportAccessAuthor({ grantedBy: null })).toBe("Zespół Monorise (dostęp awaryjny)");
  });
});
