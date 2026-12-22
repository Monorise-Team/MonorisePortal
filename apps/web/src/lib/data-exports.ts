import type { components } from "@monorise-team/sdk";

/** Eksport danych firmy (ADR-0120). Uprawnienie, odstęp między eksportami i terminy pilnuje Core. */
export type DataExport = components["schemas"]["DataExport"];
export type DataExportPart = DataExport["parts"][number];

/** Kolejny eksport można zlecić po 24 godzinach; Core i tak sprawdza to sam. */
const EXPORT_INTERVAL_MS = 24 * 60 * 60 * 1000;

const dateTimeFormat = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Warsaw",
});

const listFormat = new Intl.ListFormat("pl-PL", { type: "conjunction" });

export const formatExportTime = (iso: string): string => dateTimeFormat.format(new Date(iso));

/** Kiedy wolno zlecić następny eksport; `null`, gdy już teraz. */
export function nextExportAt(exports: readonly DataExport[], now = Date.now()): string | null {
  const latest = Math.max(0, ...exports.map((item) => Date.parse(item.createdAt)));
  const next = latest + EXPORT_INTERVAL_MS;
  return latest > 0 && next > now ? new Date(next).toISOString() : null;
}

/** Czy pliki można pobierać: dopiero po zakończeniu albo po 24 godzinach, gdy czegoś wciąż brakuje. */
export const canDownload = (item: DataExport): boolean => item.status === "READY" || item.status === "PARTIAL";

export interface ExportNotice {
  tone: "accent" | "warning" | "success";
  title: string;
  message: string;
}

/** Stan eksportu jednym zdaniem; wygasły eksport jest już tylko na liście wcześniejszych. */
export function exportNotice(item: DataExport): ExportNotice | null {
  if (item.status === "EXPIRED") return null;
  if (item.status === "PREPARING") {
    return {
      tone: "accent",
      title: "Przygotowujemy eksport",
      message: "Możesz zamknąć tę stronę. Gdy wszystko będzie gotowe, dostaniesz e-mail.",
    };
  }
  const until = item.expiresAt ? ` do ${formatExportTime(item.expiresAt)}` : "";
  if (item.status === "READY") {
    return {
      tone: "success",
      title: "Eksport jest gotowy",
      message: `Możesz pobrać pliki${until}. Potem zostaną usunięte.`,
    };
  }
  const missing = item.parts.filter((part) => part.completedAt === null).map((part) => part.name);
  const hasFiles = item.parts.some((part) => part.files.length > 0);
  return {
    tone: "warning",
    title: "Eksport nie jest jeszcze kompletny",
    message:
      `Brakuje: ${listFormat.format(missing)}. ` +
      (hasFiles ? `Pozostałe pliki możesz pobrać${until}. ` : "") +
      "Gdy reszta będzie gotowa, dostaniesz e-mail.",
  };
}
