import { employeeAccountRoute } from "@/server/employees";

export const dynamic = "force-dynamic";

/**
 * Reset drugiego składnika logowania pracownika (ADR-0117; Core: właściciel albo `core.employees.manage`
 * w zakresie osoby, nie sobie i nie właścicielowi). Osoba dostaje e-mail i ustawia MFA od nowa.
 */
export const POST = employeeAccountRoute("mfa-reset", (core, input) => core.resetEmployeeMfa(input));
