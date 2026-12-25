import type { Invoice } from "@monorise-team/sdk";
import { describe, expect, it } from "vitest";
import {
  countryOptions,
  formatAmount,
  formatBankAccount,
  formatDay,
  formatPeriod,
  isInvoiceFile,
  transferLines,
} from "../src/lib/billing";

const plain = (text: string | undefined) => text?.replace(/\s/g, " ");

const invoice = (changes: Partial<Invoice> = {}): Invoice => ({
  id: "01936f4e-1000-7000-8000-000000000001",
  kind: "INVOICE",
  number: "FV/12/2026/001",
  ksefNumber: "1111111111-20261220-AA79F20B80C2-D7",
  verificationUrl: "https://qr.ksef.mf.gov.pl/invoice/1111111111/20-12-2026/abc",
  issueDate: "2026-12-20",
  periodFrom: "2027-01-01",
  periodTo: "2027-01-31",
  dueDate: "2027-01-10",
  currency: "PLN",
  netMinor: 100_000,
  vatMinor: 23_000,
  grossMinor: 123_000,
  vatLines: [{ vatRate: "23", netMinor: 100_000, vatMinor: 23_000 }],
  seller: { name: "Monorise", taxId: "1111111111" },
  buyer: { name: "Acme", taxId: "1234563218" },
  bankAccount: "11222233334444555566667777",
  corrects: [],
  correctionReason: null,
  paidDate: null,
  paymentStatus: "DUE",
  amountDueMinor: 123_000,
  createdAt: "2026-12-20T10:00:00.000Z",
  ...changes,
});

describe("dane do przelewu", () => {
  it("podaje kwotę po korekcie i wartości gotowe do wklejenia w banku", () => {
    const lines = transferLines(invoice({ amountDueMinor: 98_400, paymentStatus: "OVERDUE" }));
    expect(lines?.map(({ label, value, copy }) => [label, plain(value), copy])).toEqual([
      ["Numer konta", "11 2222 3333 4444 5555 6666 7777", "11222233334444555566667777"],
      ["Kwota", "984,00 zł", "984,00"],
      ["Tytuł przelewu", "1111111111-20261220-AA79F20B80C2-D7", "1111111111-20261220-AA79F20B80C2-D7"],
    ]);
    expect(transferLines(invoice({ amountDueMinor: 123_456_700 }))?.[1]?.copy).toBe("1234567,00");
  });

  it("nie pokazuje ich, gdy nie ma czego płacić albo faktura nie podaje konta", () => {
    expect(transferLines(invoice({ paymentStatus: "PAID" }))).toBeNull();
    expect(transferLines(invoice({ paymentStatus: "NOTHING_DUE" }))).toBeNull();
    expect(transferLines(invoice({ bankAccount: null }))).toBeNull();
  });

  it("grupuje polski numer konta i IBAN", () => {
    expect(formatBankAccount("11222233334444555566667777")).toBe("11 2222 3333 4444 5555 6666 7777");
    expect(formatBankAccount("DE89370400440532013000")).toBe("DE89 3704 0044 0532 0130 00");
  });
});

it("formatuje kwoty, dni i okres", () => {
  expect(plain(formatAmount(-24_600, "PLN"))).toBe("-246,00 zł");
  expect(plain(formatAmount(50, "EUR"))).toBe("0,50 €");
  expect(formatDay("2026-12-31")).toBe("31 grudnia 2026");
  expect(formatPeriod(invoice())).toBe("1 stycznia 2027 – 31 stycznia 2027");
  expect(formatPeriod(invoice({ periodTo: "2027-01-01" }))).toBe("1 stycznia 2027");
  expect(formatPeriod(invoice({ periodFrom: null }))).toBeNull();
});

it("zna pliki faktury i kraje z Polską na początku", () => {
  expect(["pdf", "xml", "upo", "zip"].map(isInvoiceFile)).toEqual([true, true, true, false]);
  expect(countryOptions()[0]).toEqual({ code: "PL", name: "Polska" });
  expect(countryOptions("NO").some(({ code }) => code === "NO")).toBe(true);
});
