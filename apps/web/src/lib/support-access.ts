import type { components } from "@monorise-team/sdk";

/** Zgoda właściciela na czasowy wgląd zespołu Monorise w aplikacje firmy (ADR-0119). Zasad pilnuje Core. */
export type SupportAccessGrant = components["schemas"]["SupportAccessGrant"];
export type CreateSupportAccessGrant = components["schemas"]["CreateSupportAccessGrant"];
type Entitlement = components["schemas"]["Entitlement"];

/** Czas dostępu do wyboru; Core przyjmuje od 1 godziny do 7 dni. */
export const SUPPORT_ACCESS_DURATIONS: readonly { readonly hours: number; readonly label: string }[] = [
  { hours: 1, label: "1 godzina" },
  { hours: 8, label: "8 godzin" },
  { hours: 24, label: "1 dzień" },
  { hours: 48, label: "2 dni" },
  { hours: 72, label: "3 dni" },
  { hours: 168, label: "7 dni" },
];
export const DEFAULT_SUPPORT_ACCESS_HOURS = 48;
export const SUPPORT_ACCESS_REASON_MAX_LENGTH = 500;

const dateTimeFormat = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Warsaw",
});
const listFormat = new Intl.ListFormat("pl-PL", { type: "conjunction" });

export const formatSupportAccessTime = (iso: string): string => dateTimeFormat.format(new Date(iso));

export const supportAccessProducts = (grant: Pick<SupportAccessGrant, "products">): string =>
  listFormat.format(grant.products.map(({ name }) => name));

/** Dostęp awaryjny działa bez zgody firmy i nie da się go odwołać w Portalu (ADR-0119). */
export const isEmergencyAccess = (grant: Pick<SupportAccessGrant, "kind">): boolean => grant.kind === "EMERGENCY";

/** Działający dostęp jako lista „nazwa i wartość”: przy zgodzie osoba z firmy, przy awaryjnym dwie z Monorise. */
export function supportAccessFacts(grant: SupportAccessGrant): readonly (readonly [string, string])[] {
  const people: readonly (readonly [string, string])[] = grant.emergency
    ? [
        ["Prośba", grant.emergency.requestedBy],
        ["Zatwierdzenie", grant.emergency.approvedBy],
      ]
    : [["Kto udzielił", grant.grantedBy?.name ?? "Osoba spoza firmy"]];
  return [
    ["Działa do", formatSupportAccessTime(grant.expiresAt)],
    ["Od", formatSupportAccessTime(grant.startsAt)],
    ...people,
    ...(grant.reason ? [["Powód", grant.reason] as const] : []),
  ];
}

/** Jak skończył się wcześniejszy dostęp. */
export const supportAccessEnding = (grant: Pick<SupportAccessGrant, "status" | "revokedByOperator">): string => {
  if (grant.status !== "REVOKED") return "Wygasł";
  return grant.revokedByOperator ? "Zakończony przez Monorise" : "Odwołany";
};

/** Aplikacje, do których firma ma teraz dostęp, bez powtórzeń: tylko na nie Core przyjmie zgodę. */
export function supportableProducts(
  entitlements: readonly Pick<Entitlement, "product" | "status" | "startsAt" | "endsAt">[],
  now = Date.now(),
): string[] {
  const active = entitlements.filter(
    ({ status, startsAt, endsAt }) =>
      status === "ACTIVE" && Date.parse(startsAt) <= now && (endsAt === null || Date.parse(endsAt) > now),
  );
  return [...new Set(active.map(({ product }) => product))].sort();
}

/** Treść zgody z formularza; tekst to powód odrzucenia dla osoby. */
export function parseSupportAccessForm(form: FormData): CreateSupportAccessGrant | string {
  const products = form.getAll("products").filter((value): value is string => typeof value === "string");
  if (products.length === 0) return "Wybierz co najmniej jedną aplikację.";
  const durationHours = Number(form.get("durationHours"));
  if (!SUPPORT_ACCESS_DURATIONS.some(({ hours }) => hours === durationHours)) return "Wybierz czas z listy.";
  const reason = form.get("reason");
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  return { products: [...new Set(products)], durationHours, ...(trimmed && { reason: trimmed }) };
}
