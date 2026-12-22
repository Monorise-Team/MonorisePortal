import type { Employee } from "@monorise-team/sdk";
import { describe, expect, it } from "vitest";
import {
  canReceiveAccess,
  canResetEmployeeMfa,
  employeeAccountAction,
  employeeMfaView,
  employeeOptionLabel,
  hasActiveAccount,
  namesByAccount,
  shouldSuggestDeactivation,
} from "../src/lib/employees";

const employee = (overrides: Partial<Employee>): Employee => ({
  id: "01936f4e-9b2c-7d4e-8f5a-000000000001",
  accountId: "01936f4e-8a1b-7c3d-9e2f-000000000001",
  accountStatus: "ACTIVE",
  firstName: "Anna",
  lastName: "Nowak",
  workEmail: null,
  jobTitle: null,
  status: "ACTIVE",
  workSchedule: null,
  ...overrides,
});

describe("pracownicy w wyborach Portalu", () => {
  it("dopuszcza tylko pracujące osoby z aktywnym kontem", () => {
    expect(hasActiveAccount(employee({}))).toBe(true);
    expect(hasActiveAccount(employee({ accountStatus: "INVITED" }))).toBe(false);
    expect(hasActiveAccount(employee({ accountStatus: "DEACTIVATED" }))).toBe(false);
    expect(hasActiveAccount(employee({ accountId: null, accountStatus: null }))).toBe(false);
    expect(hasActiveAccount(employee({ status: "FORMER" }))).toBe(false);
  });

  it("pozwala nadać dostęp i role także zaproszonym kontom oraz oznacza je na liście wyboru", () => {
    expect(canReceiveAccess(employee({}))).toBe(true);
    expect(canReceiveAccess(employee({ accountStatus: "INVITED" }))).toBe(true);
    expect(canReceiveAccess(employee({ accountStatus: "DEACTIVATED" }))).toBe(false);
    expect(canReceiveAccess(employee({ accountId: null, accountStatus: null }))).toBe(false);
    expect(canReceiveAccess(employee({ status: "FORMER", accountStatus: "INVITED" }))).toBe(false);

    expect(employeeOptionLabel(employee({ accountStatus: "ACTIVE" }))).toBe("Anna Nowak");
    expect(employeeOptionLabel(employee({ accountStatus: "INVITED" }))).toBe("Anna Nowak (zaproszenie wysłane)");
  });

  it("zna imiona także zaproszonych kont, ale pomija osoby bez konta", () => {
    const names = namesByAccount([
      employee({ accountId: "a", firstName: "Ewa", lastName: "Zielińska", accountStatus: "INVITED" }),
      employee({ accountId: null, accountStatus: null, firstName: "Piotr" }),
    ]);
    expect([...names]).toEqual([["a", "Ewa Zielińska"]]);
  });

  it("pokazuje wyłączanie lub włączanie konta poza własnym kontem i przypadkami odrzucanymi przez Core", () => {
    const current = {
      accountId: "01936f4e-8a1b-7c3d-9e2f-000000000099",
      employeeId: "01936f4e-9b2c-7d4e-8f5a-000000000099",
    };

    expect(employeeAccountAction(employee({}), current)).toBe("deactivate");
    expect(employeeAccountAction(employee({ status: "FORMER" }), current)).toBe("deactivate");
    expect(employeeAccountAction(employee({ accountStatus: "DEACTIVATED" }), current)).toBe("reactivate");
    expect(employeeAccountAction(employee({ status: "FORMER", accountStatus: "DEACTIVATED" }), current)).toBe(
      "reactivate",
    );

    expect(employeeAccountAction(employee({ accountId: current.accountId }), current)).toBeNull();
    expect(employeeAccountAction(employee({ id: current.employeeId }), current)).toBeNull();
    expect(employeeAccountAction(employee({}), null)).toBeNull();
    expect(employeeAccountAction(employee({ accountId: null, accountStatus: null }), current)).toBeNull();
    expect(employeeAccountAction(employee({ accountStatus: "INVITED" }), current)).toBeNull();
    expect(employeeAccountAction(employee({ status: "ANONYMIZED", accountStatus: "DEACTIVATED" }), current)).toBeNull();
  });

  it("podpowiada wyłączenie konta byłemu pracownikowi z działającym kontem (ADR-0106)", () => {
    expect(shouldSuggestDeactivation(employee({ status: "FORMER", accountStatus: "ACTIVE" }))).toBe(true);
    expect(shouldSuggestDeactivation(employee({ status: "FORMER", accountStatus: "DEACTIVATED" }))).toBe(false);
    expect(shouldSuggestDeactivation(employee({ status: "ACTIVE", accountStatus: "ACTIVE" }))).toBe(false);
    expect(shouldSuggestDeactivation(employee({ status: "FORMER", accountId: null, accountStatus: null }))).toBe(false);
  });

  it("pokazuje stan MFA tylko wtedy, gdy Core go podał, i nie przy kontach bez aktywacji (ADR-0117)", () => {
    expect(employeeMfaView(employee({ mfa: { enabled: true, required: true } }))).toEqual({
      label: "MFA włączone",
      tone: "success",
    });
    expect(employeeMfaView(employee({ mfa: { enabled: false, required: true } }))).toEqual({
      label: "bez MFA — wymagane",
      tone: "warning",
    });
    expect(employeeMfaView(employee({ mfa: { enabled: false, required: false } }))).toEqual({
      label: "bez MFA",
      tone: "neutral",
    });
    expect(employeeMfaView(employee({}))).toBeNull();
    expect(employeeMfaView(employee({ mfa: null }))).toBeNull();
    expect(employeeMfaView(employee({ accountStatus: "INVITED", mfa: { enabled: false, required: true } }))).toBeNull();
    expect(
      employeeMfaView(employee({ accountId: null, accountStatus: null, mfa: { enabled: false, required: false } })),
    ).toBeNull();
  });

  it("pozwala zresetować MFA innej osobie z włączonym drugim składnikiem", () => {
    const current = {
      accountId: "01936f4e-8a1b-7c3d-9e2f-000000000099",
      employeeId: "01936f4e-9b2c-7d4e-8f5a-000000000099",
    };
    const withMfa = { mfa: { enabled: true, required: false } };

    expect(canResetEmployeeMfa(employee(withMfa), current)).toBe(true);
    expect(canResetEmployeeMfa(employee({ ...withMfa, accountStatus: "DEACTIVATED" }), current)).toBe(true);

    expect(canResetEmployeeMfa(employee({ mfa: { enabled: false, required: true } }), current)).toBe(false);
    expect(canResetEmployeeMfa(employee({}), current)).toBe(false);
    expect(canResetEmployeeMfa(employee({ ...withMfa, accountId: current.accountId }), current)).toBe(false);
    expect(canResetEmployeeMfa(employee({ ...withMfa, id: current.employeeId }), current)).toBe(false);
    expect(canResetEmployeeMfa(employee({ ...withMfa, status: "ANONYMIZED" }), current)).toBe(false);
    expect(canResetEmployeeMfa(employee(withMfa), null)).toBe(false);
  });
});
