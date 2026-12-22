import type { components } from "@monorise-team/sdk";

export type OrganizationUsage = components["schemas"]["OrganizationUsageList"][number];

const KIB = 1024;
const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

const dateTimeFormat = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Warsaw",
});

/** Rozmiar po polsku, np. „8,2 GB” (1 GB = 1024 MB, tak jak liczy limit Core). */
export function formatBytes(bytes: number): string {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= KIB && unit < UNITS.length - 1) {
    value /= KIB;
    unit += 1;
  }
  const formatted = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: unit < 2 ? 0 : 1 }).format(value);
  return `${formatted} ${UNITS[unit]}`;
}

/** Zajęta część limitu w procentach, w dół: 99,9% to jeszcze nie 100%. */
export function usagePercent(used: number, limit: number): number {
  return limit > 0 ? Math.floor((Math.max(0, used) / limit) * 100) : 100;
}

export function formatUsagePercent(used: number, limit: number): string {
  const percent = usagePercent(used, limit);
  return percent === 0 && used > 0 ? "poniżej 1%" : `${percent}%`;
}

/** Data ostatniego raportu aplikacji, np. „22 grudnia, 20:15”. */
export function formatMeasuredAt(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormat.format(date);
}

/** Zużycie miejsca na pliki z listy zasobów firmy. */
export function findStorageUsage(items: readonly OrganizationUsage[]): OrganizationUsage | null {
  return items.find((item) => item.limitKey === "storage.bytes") ?? null;
}

export interface StorageNotice {
  tone: "warning" | "danger";
  title: string;
  message: string;
}

/** Podpowiedź przy 80% i 100% limitu, z tą samą radą co w e-mailu z Core. */
export function storageNotice(usage: Pick<OrganizationUsage, "state" | "used" | "limit">): StorageNotice | null {
  const advice = "Usuń niepotrzebne pliki albo poproś Monorise o więcej miejsca.";
  if (usage.state === "EXCEEDED") {
    return {
      tone: "danger",
      title: "Miejsce na pliki się skończyło",
      message: `Nowych plików nie da się teraz dodać w żadnej aplikacji. Zapisane pliki i reszta pracy działają bez zmian. ${advice}`,
    };
  }
  if (usage.state === "WARNING") {
    return {
      tone: "warning",
      title: `Zostało ${formatBytes(usage.limit - usage.used)}`,
      message: `Gdy miejsce się skończy, nie będzie można dodawać nowych plików. ${advice}`,
    };
  }
  return null;
}
