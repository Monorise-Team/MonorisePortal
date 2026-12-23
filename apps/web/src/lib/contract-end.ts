import type { components } from "@monorise-team/sdk";
import { formatExportTime } from "./data-exports";

type Organization = Pick<components["schemas"]["Organization"], "status" | "deletionScheduledAt">;

export interface ContractEndNotice {
  title: string;
  message: string;
  /** Czy pokazać przejście do eksportu: tylko właścicielowi i tylko przed terminem usunięcia. */
  showExport: boolean;
}

/** Pasek po końcu umowy (ADR-0120): kiedy znikną dane firmy i kto może wcześniej pobrać ich komplet. */
export function contractEndNotice(
  organization: Organization,
  isOwner: boolean,
  now = Date.now(),
): ContractEndNotice | null {
  const { status, deletionScheduledAt } = organization;
  if (status !== "OFFBOARDING" || !deletionScheduledAt) return null;
  const title = "Umowa firmy się zakończyła";
  if (Date.parse(deletionScheduledAt) <= now) {
    return { title, message: "Usuwamy dane firmy ze wszystkich aplikacji Monorise.", showExport: false };
  }
  return {
    title,
    message:
      `Dane firmy usuniemy ${formatExportTime(deletionScheduledAt)}. ` +
      (isOwner ? "Wcześniej pobierz ich komplet." : "Do tego czasu ich komplet może pobrać właściciel firmy."),
    showExport: isOwner,
  };
}
