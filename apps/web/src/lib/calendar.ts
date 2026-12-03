import type { components } from "@monorise-team/sdk";
import type { BadgeTone } from "@monorise-team/ui";

export type CalendarDayKind = components["schemas"]["CalendarDayKind"];
export type WeekendHoliday = components["schemas"]["WeekendHoliday"];

export const DAYS_OFF_PATH = "/settings/days-off";

export const CALENDAR_DAY_KIND: Record<CalendarDayKind, { label: string; tone: BadgeTone }> = {
  STATUTORY: { label: "święto ustawowe", tone: "neutral" },
  COMPANY_DAY_OFF: { label: "dzień wolny firmy", tone: "accent" },
};

const MIN_CALENDAR_YEAR = 2000;
const MAX_CALENDAR_YEAR = 2100;

const warsawYearFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  timeZone: "Europe/Warsaw",
});

const longDateFormat = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const weekdayFormat = new Intl.DateTimeFormat("pl-PL", {
  weekday: "long",
  timeZone: "UTC",
});

/** Zwraca bieżący rok kalendarzowy w polskiej strefie czasowej (`Europe/Warsaw`). */
export function getCurrentCalendarYear(now: Date = new Date()): number {
  return Number(warsawYearFormat.format(now));
}

/** Zwraca lata dostępne w przełączniku kalendarza (bieżący oraz kolejny rok). */
export function getSelectableCalendarYears(currentYear: number): readonly [number, number] {
  return [currentYear, currentYear + 1];
}

/** Parsuje czterocyfrowy rok kalendarzowy w dopuszczalnym zakresie albo zwraca `null`. */
export function parseCalendarYear(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw >= MIN_CALENDAR_YEAR && raw <= MAX_CALENDAR_YEAR ? raw : null;
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const year = Number(trimmed);
  return year >= MIN_CALENDAR_YEAR && year <= MAX_CALENDAR_YEAR ? year : null;
}

/** Wybiera rok z parametru adresu, jeśli mieści się w dostępnych latach; w przeciwnym razie bieżący rok. */
export function resolveCalendarYear(raw: string | undefined, currentYear: number): number {
  const parsed = parseCalendarYear(raw);
  const selectable = getSelectableCalendarYears(currentYear);
  return parsed !== null && selectable.includes(parsed) ? parsed : currentYear;
}

/** Sprawdza, czy napis jest prawdziwą datą kalendarzową w formacie `RRRR-MM-DD`. */
export function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Formatuje datę `RRRR-MM-DD` po polsku, np. „15 sierpnia 2026”. */
export function formatCalendarDateLong(date: string): string {
  if (!isCalendarDate(date)) return date;
  return longDateFormat.format(new Date(`${date}T00:00:00Z`));
}

/** Zwraca polską nazwę dnia tygodnia dla daty `RRRR-MM-DD`, np. „sobota”. */
export function formatCalendarWeekday(date: string): string {
  if (!isCalendarDate(date)) return "";
  return weekdayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** Treść podpowiedzi o święcie przypadającym w sobotę (art. 130 § 2 KP, ADR-0107). */
export function formatWeekendHolidayHint(holiday: Pick<WeekendHoliday, "date" | "name">): string {
  return `${formatCalendarDateLong(holiday.date)} wypada w sobotę — wyznacz dzień wolny (${holiday.name}).`;
}

/** Adres strony dni wolnych z opcjonalnym parametrem `?year=…` (tylko zweryfikowany rok). */
export function buildDaysOffHref(year?: string | number | null): string {
  const parsed = parseCalendarYear(year);
  return parsed === null ? DAYS_OFF_PATH : `${DAYS_OFF_PATH}?year=${parsed}`;
}

/** Adres akcji formularza dodawania dnia wolnego z zachowaniem wybranego roku powrotu. */
export function buildCreateDayOffAction(year: number): string {
  return `/api/organization/days-off?year=${year}`;
}

/** Adres akcji formularza usuwania dnia wolnego z zachowaniem wybranego roku powrotu. */
export function buildDeleteDayOffAction(dayOffId: string, year: number): string {
  return `/api/organization/days-off/${dayOffId}/delete?year=${year}`;
}
