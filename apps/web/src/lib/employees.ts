import type { Employee } from "@monorise-team/sdk";

/**
 * Osoba, której można przekazać rolę właściciela: pracuje i ma aktywne konto
 * (nie zaproszone, nie dezaktywowane). Core i tak to sprawdza; tu chodzi o to, żeby nie pokazywać
 * wyborów, które skończą się odmową.
 */
export const hasActiveAccount = (employee: Employee): employee is Employee & { accountId: string } =>
  employee.status === "ACTIVE" && employee.accountStatus === "ACTIVE" && employee.accountId !== null;

/**
 * Osoba, której można nadać dostęp do aplikacji albo przypisać rolę: pracuje i ma konto aktywne
 * albo z wysłanym zaproszeniem (Core pozwala nadawać dostęp i role kontom `INVITED`).
 */
export const canReceiveAccess = (employee: Employee): employee is Employee & { accountId: string } =>
  employee.status === "ACTIVE" &&
  (employee.accountStatus === "ACTIVE" || employee.accountStatus === "INVITED") &&
  employee.accountId !== null;

/** Etykieta osoby na liście wyboru z oznaczeniem oczekującego zaproszenia. */
export const employeeOptionLabel = (employee: Pick<Employee, "firstName" | "lastName" | "accountStatus">): string =>
  employee.accountStatus === "INVITED"
    ? `${employee.firstName} ${employee.lastName} (zaproszenie wysłane)`
    : `${employee.firstName} ${employee.lastName}`;

/** Imię i nazwisko po identyfikatorze konta (także zaproszonych i dezaktywowanych) do opisu istniejących wpisów. */
export const namesByAccount = (employees: readonly Employee[]): Map<string, string> =>
  new Map(
    employees
      .filter((employee) => employee.accountId)
      .map((employee) => [employee.accountId!, `${employee.firstName} ${employee.lastName}`]),
  );

export type EmployeeAccountAction = "deactivate" | "reactivate";

export interface CurrentAccountIdentity {
  accountId: string;
  employeeId?: string;
}

/**
 * Akcja zmiany dostępności konta pracownika na liście (`/employees`): wyłączenie dla `ACTIVE`,
 * włączenie dla `DEACTIVATED`. Ukryte dla osób bez konta, kont zaproszonych, pracowników
 * zanonimizowanych oraz dla zalogowanej osoby (gdy jest właścicielem, dotyczy też roli właściciela;
 * dla pozostałych osób z `core.employees.manage` ochronę konta właściciela wymusza Core kodem `409 CONFLICT`).
 */
export function employeeAccountAction(
  employee: Employee,
  current: CurrentAccountIdentity | null,
): EmployeeAccountAction | null {
  if (!current || employee.accountId === null || employee.status === "ANONYMIZED") return null;
  if (employee.accountId === current.accountId || employee.id === current.employeeId) return null;
  if (employee.accountStatus === "ACTIVE") return "deactivate";
  if (employee.accountStatus === "DEACTIVATED") return "reactivate";
  return null;
}

/**
 * Podpowiedź dla Ownera i kadr (ADR-0106): zatrudnienie zakończyło się (np. koniec umowy w HiraHR), a konto
 * logowania dalej działa. Core celowo nie wyłącza konta sam; decyzja zostaje w Portalu.
 */
export const shouldSuggestDeactivation = (employee: Employee): boolean =>
  employee.status === "FORMER" && employee.accountStatus === "ACTIVE" && employee.accountId !== null;

export interface EmployeeMfaView {
  label: string;
  tone: "success" | "warning" | "neutral";
}

/**
 * Stan drugiego składnika logowania na liście (ADR-0117). Core podaje `mfa` tylko przy osobach, którymi pytający
 * może zarządzać; przy pozostałych, bez konta i z oczekującym zaproszeniem nic nie pokazujemy.
 */
export function employeeMfaView(employee: Employee): EmployeeMfaView | null {
  const mfa = employee.mfa;
  if (!mfa || employee.accountId === null || employee.accountStatus === "INVITED") return null;
  if (mfa.enabled) return { label: "MFA włączone", tone: "success" };
  if (mfa.required) return { label: "bez MFA — wymagane", tone: "warning" };
  return { label: "bez MFA", tone: "neutral" };
}

/**
 * Czy pokazać „Zresetuj MFA”: osoba ma włączony drugi składnik, a Core podał jej stan (pytający może nią
 * zarządzać). Nie przy sobie; konto właściciela i tak chroni Core kodem `409 CONFLICT`.
 */
export function canResetEmployeeMfa(employee: Employee, current: CurrentAccountIdentity | null): boolean {
  if (!current || employee.accountId === null || employee.status === "ANONYMIZED") return false;
  if (employee.accountId === current.accountId || employee.id === current.employeeId) return false;
  return employee.mfa?.enabled === true;
}
