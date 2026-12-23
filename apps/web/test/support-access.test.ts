import { describe, expect, it } from "vitest";
import {
  DEFAULT_SUPPORT_ACCESS_HOURS,
  SUPPORT_ACCESS_DURATIONS,
  formatSupportAccessTime,
  isEmergencyAccess,
  supportAccessEnding,
  supportAccessFacts,
  supportAccessProducts,
  supportableProducts,
  type SupportAccessGrant,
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
  });

  const accountId = "01936f4e-1000-7000-8000-000000000001";
  const consent: SupportAccessGrant = {
    id: "01936f4e-1000-7000-8000-000000000002",
    kind: "CONSENT",
    status: "ACTIVE",
    products: [{ key: "timotime", name: "TimoTime" }],
    reason: null,
    startsAt: "2026-12-23T11:15:00.000Z",
    expiresAt: "2026-12-25T11:15:00.000Z",
    grantedBy: { accountId, name: "Anna Nowak" },
    emergency: null,
    revokedAt: null,
    revokedBy: null,
    revokedByOperator: null,
  };

  it("przy zgodzie pokazuje osobę z firmy, a powód tylko, gdy jest", () => {
    expect(supportAccessFacts(consent)).toEqual([
      ["Działa do", "25 grudnia 2026 12:15"],
      ["Od", "23 grudnia 2026 12:15"],
      ["Kto udzielił", "Anna Nowak"],
    ]);
    const former = { ...consent, reason: "Zgłoszenie 123", grantedBy: { accountId, name: null } };
    expect(supportAccessFacts(former).slice(2)).toEqual([
      ["Kto udzielił", "Osoba spoza firmy"],
      ["Powód", "Zgłoszenie 123"],
    ]);
  });

  it("przy dostępie awaryjnym pokazuje powód i obie osoby z Monorise", () => {
    const emergency: SupportAccessGrant = {
      ...consent,
      kind: "EMERGENCY",
      grantedBy: null,
      reason: "Awaria bazy TimoTime",
      emergency: { requestedBy: "Jan Operator", approvedBy: "Ewa Dyżurna" },
    };
    expect(isEmergencyAccess(emergency)).toBe(true);
    expect(isEmergencyAccess(consent)).toBe(false);
    expect(supportAccessFacts(emergency).slice(2)).toEqual([
      ["Prośba", "Jan Operator"],
      ["Zatwierdzenie", "Ewa Dyżurna"],
      ["Powód", "Awaria bazy TimoTime"],
    ]);
  });

  it("mówi, jak skończył się dostęp", () => {
    expect(supportAccessEnding({ status: "EXPIRED", revokedByOperator: null })).toBe("Wygasł");
    expect(supportAccessEnding({ status: "REVOKED", revokedByOperator: null })).toBe("Odwołany");
    expect(supportAccessEnding({ status: "REVOKED", revokedByOperator: "Jan Operator" })).toBe(
      "Zakończony przez Monorise",
    );
  });
});
