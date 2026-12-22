import type { DataRequest, DataRequestProduct, DataRetention, Employee } from "@monorise-team/sdk";
import type { CurrentAccountIdentity } from "./employees";
import { productLabel } from "./products";

/** Usunięcie danych osoby (ADR-0120). Uprawnienie i wszystkie warunki sprawdza Core. */

export const HR_PRODUCT = "hirahr";

export type DataRemovalOption = "available" | "still-employed";

/**
 * Czy pokazać „Usuń dane osoby”. Dopiero gdy konto jest wyłączone albo osoba go nie ma, bo inaczej pierwszym krokiem
 * jest „Wyłącz konto”. W firmie z HiraHR o końcu pracy decyduje umowa, więc bez niego podpowiadamy, co zrobić najpierw.
 */
export function dataRemovalOption(
  employee: Employee,
  current: CurrentAccountIdentity,
  usesHiraHr: boolean,
): DataRemovalOption | null {
  if (employee.status === "ANONYMIZED" || employee.accountStatus === "ACTIVE") return null;
  if (employee.id === current.employeeId) return null;
  return employee.status === "ACTIVE" && usesHiraHr ? "still-employed" : "available";
}

const RETAINED_DATA: Record<DataRetention["reason"], string> = {
  EMPLOYEE_FILES: "akta pracownicze",
  WORKING_TIME_RECORDS: "ewidencję czasu pracy",
  ACCOUNTING_DOCUMENTS: "dokumenty księgowe",
};

// Sam dzień bez godziny, więc bez przeliczania na strefę czasową
const dayFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "long", timeZone: "UTC" });

/** Stan usuwania w jednej aplikacji, np. „HiraHR przechowuje akta pracownicze do 31 grudnia 2036, bo wymaga tego prawo.” */
export function productRemovalText({ product, status, retention }: DataRequestProduct): string {
  const name = productLabel(product);
  if (status === "PENDING") return `${name}: usuwanie w toku.`;
  if (!retention) return `${name}: dane usunięte.`;
  const until = dayFormat.format(new Date(`${retention.until}T00:00:00Z`));
  return `${name} przechowuje ${RETAINED_DATA[retention.reason]} do ${until}, bo wymaga tego prawo.`;
}

/** Zlecenia usunięcia danych według osoby. */
export const removalsByEmployee = (requests: readonly DataRequest[]): Map<string, DataRequest> =>
  new Map(requests.flatMap((request) => (request.employeeId ? [[request.employeeId, request] as const] : [])));
