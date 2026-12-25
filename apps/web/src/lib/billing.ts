import type { Invoice, InvoicePaymentStatus } from "@monorise-team/sdk";
import type { BadgeTone } from "@monorise-team/ui";

export const BILLING_PATH = "/billing";

/** Uprawnienie Core w zakresie całej firmy do zmiany danych do faktury (ADR-0127). */
export const BILLING_MANAGE_PERMISSION = "core.billing.manage";

export const INVOICE_FILES = ["pdf", "xml", "upo"] as const;
export type InvoiceFileName = (typeof INVOICE_FILES)[number];
export const isInvoiceFile = (value: string): value is InvoiceFileName => INVOICE_FILES.some((file) => file === value);

export const PAYMENT_STATUSES: Readonly<
  Record<InvoicePaymentStatus, { readonly label: string; readonly tone: BadgeTone }>
> = {
  DUE: { label: "Do zapłaty", tone: "warning" },
  OVERDUE: { label: "Po terminie", tone: "danger" },
  PAID: { label: "Zapłacona", tone: "success" },
  NOTHING_DUE: { label: "Nic do zapłaty", tone: "neutral" },
};

const dayFormat = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Warsaw",
});
/** Dzień bez godziny (`RRRR-MM-DD`), np. „10 stycznia 2027”. */
export const formatDay = (day: string): string => dayFormat.format(new Date(`${day}T12:00:00.000Z`));

/** Okres rozliczenia; `null`, gdy faktura go nie podaje. */
export function formatPeriod({ periodFrom, periodTo }: Pick<Invoice, "periodFrom" | "periodTo">): string | null {
  if (periodFrom === null || periodTo === null) return null;
  return periodFrom === periodTo ? formatDay(periodFrom) : `${formatDay(periodFrom)} – ${formatDay(periodTo)}`;
}

/** Kwota w setnych częściach waluty, np. `123000` w `PLN` to 1230,00 zł. */
export const formatAmount = (minor: number, currency: string): string =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency, minimumFractionDigits: 2 }).format(minor / 100);

const amountFormat = new Intl.NumberFormat("pl-PL", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: false,
});

/** Numer konta w grupach po 4 znaki; polski numer bez prefiksu kraju zaczyna się od 2 cyfr kontrolnych. */
export function formatBankAccount(account: string): string {
  const [start, rest] = /^\d{26}$/.test(account) ? [account.slice(0, 2), account.slice(2)] : ["", account];
  return [start, ...(rest.match(/.{1,4}/g) ?? [])].filter(Boolean).join(" ");
}

export interface TransferLine {
  readonly label: string;
  readonly value: string;
  /** Wartość do wklejenia w banku: bez spacji i waluty. */
  readonly copy: string;
}

/** Dane do przelewu, gdy jest co zapłacić, a faktura podaje numer konta. */
export function transferLines(invoice: Invoice): readonly TransferLine[] | null {
  if (invoice.paymentStatus !== "DUE" && invoice.paymentStatus !== "OVERDUE") return null;
  if (invoice.bankAccount === null) return null;
  return [
    { label: "Numer konta", value: formatBankAccount(invoice.bankAccount), copy: invoice.bankAccount },
    {
      label: "Kwota",
      value: formatAmount(invoice.amountDueMinor, invoice.currency),
      copy: amountFormat.format(invoice.amountDueMinor / 100),
    },
    { label: "Tytuł przelewu", value: invoice.ksefNumber, copy: invoice.ksefNumber },
  ];
}

/** Kraje, z których Core przyjmuje numer: Polska (NIP), a potem Unia i Irlandia Północna (VAT UE). */
const COUNTRY_CODES = "AT BE BG HR CY CZ DK EE FI FR GR ES NL IE LT LU LV MT DE PT RO SK SI SE HU GB IT".split(" ");
const countryNames = new Intl.DisplayNames(["pl"], { type: "region" });
export const countryName = (code: string): string => countryNames.of(code) ?? code;

/** Kraje do wyboru: najpierw Polska, potem reszta alfabetycznie; zapisany kraj spoza listy też zostaje. */
export function countryOptions(current?: string): { code: string; name: string }[] {
  const others = new Set(current && current !== "PL" ? [...COUNTRY_CODES, current] : COUNTRY_CODES);
  return [
    { code: "PL", name: countryName("PL") },
    ...[...others]
      .map((code) => ({ code, name: countryName(code) }))
      .sort((a, b) => a.name.localeCompare(b.name, "pl")),
  ];
}
