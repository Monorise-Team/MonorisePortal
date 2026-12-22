import { describe, expect, it } from "vitest";
import { parseInvitationForm } from "../src/lib/invitation-form";

const UNIT_1 = "01936f4e-1000-7000-8000-000000000001";
const UNIT_2 = "01936f4e-1000-7000-8000-000000000002";
const ROLE_1 = "01936f4e-2000-7000-8000-000000000001";
const ROLE_2 = "01936f4e-2000-7000-8000-000000000002";
const EMP_1 = "01936f4e-3000-7000-8000-000000000001";

function formOf(entries: Array<[string, string]>): FormData {
  const form = new FormData();
  for (const [key, value] of entries) form.append(key, value);
  return form;
}

describe("parsowanie formularza zaproszenia", () => {
  it("zwraca pełne ciało bez duplikatów dla wypełnionego formularza", () => {
    const result = parseInvitationForm(
      formOf([
        ["email", "  jan@acme.test  "],
        ["firstName", "Jan"],
        ["lastName", "Kowalski"],
        ["unitIds", UNIT_1],
        ["unitIds", UNIT_2],
        ["unitIds", UNIT_1],
        ["workScheduleMode", "custom"],
        ["workSchedule.day.1", "8"],
        ["workSchedule.day.2", "7,5"],
        ["apps", "timotime"],
        ["apps", "kivotasks"],
        ["apps", "timotime"],
        ["role.timotime", ROLE_1],
        ["scope.timotime", `unit:${UNIT_1}`],
        ["role.kivotasks", ROLE_2],
        ["scope.kivotasks", "org"],
      ]),
    );

    expect(result).toEqual({
      ok: true,
      body: {
        email: "jan@acme.test",
        firstName: "Jan",
        lastName: "Kowalski",
        unitIds: [UNIT_1, UNIT_2],
        workSchedule: { 1: 480, 2: 450 },
        apps: ["timotime", "kivotasks"],
        roleAssignments: [
          { roleId: ROLE_1, scopeType: "UNIT", scopeId: UNIT_1 },
          { roleId: ROLE_2, scopeType: "ORGANIZATION", scopeId: null },
        ],
      },
    });
  });

  it("pomija puste sekcje i domyślny wymiar pracy firmy", () => {
    const result = parseInvitationForm(
      formOf([
        ["email", "jan@acme.test"],
        ["firstName", "Jan"],
        ["lastName", "Kowalski"],
        ["workScheduleMode", "null"],
      ]),
    );

    expect(result).toEqual({
      ok: true,
      body: {
        email: "jan@acme.test",
        firstName: "Jan",
        lastName: "Kowalski",
      },
    });
    if (result.ok) {
      expect(Object.keys(result.body).sort()).toEqual(["email", "firstName", "lastName"]);
    }
  });

  it("zachowuje krótkie zaproszenie dla istniejącego pracownika bez konta", () => {
    expect(
      parseInvitationForm(
        formOf([
          ["email", "ewa@acme.test"],
          ["employeeId", EMP_1],
        ]),
      ),
    ).toEqual({
      ok: true,
      body: { email: "ewa@acme.test", employeeId: EMP_1 },
    });
  });

  it("ignoruje rolę dla niezaznaczonej aplikacji i pustą rolę dla zaznaczonej", () => {
    const result = parseInvitationForm(
      formOf([
        ["email", "jan@acme.test"],
        ["firstName", "Jan"],
        ["lastName", "Kowalski"],
        ["apps", "timotime"],
        ["role.timotime", ""],
        ["scope.timotime", "org"],
        ["role.kivotasks", ROLE_2],
        ["scope.kivotasks", "org"],
      ]),
    );

    expect(result).toEqual({
      ok: true,
      body: {
        email: "jan@acme.test",
        firstName: "Jan",
        lastName: "Kowalski",
        apps: ["timotime"],
      },
    });
  });

  it("zwraca błąd walidacji dla złego identyfikatora jednostki, aplikacji, roli lub zakresu", () => {
    expect(
      parseInvitationForm(
        formOf([
          ["email", "jan@acme.test"],
          ["firstName", "Jan"],
          ["lastName", "Kowalski"],
          ["unitIds", "nie-uuid"],
        ]),
      ),
    ).toMatchObject({ ok: false, field: "unitIds" });

    expect(
      parseInvitationForm(
        formOf([
          ["email", "jan@acme.test"],
          ["firstName", "Jan"],
          ["lastName", "Kowalski"],
          ["apps", "core"],
        ]),
      ),
    ).toMatchObject({ ok: false, field: "apps" });

    expect(
      parseInvitationForm(
        formOf([
          ["email", "jan@acme.test"],
          ["firstName", "Jan"],
          ["lastName", "Kowalski"],
          ["apps", "timotime"],
          ["role.timotime", "zla-rola"],
          ["scope.timotime", "org"],
        ]),
      ),
    ).toMatchObject({ ok: false, field: "roleAssignments" });

    expect(
      parseInvitationForm(
        formOf([
          ["email", "jan@acme.test"],
          ["firstName", "Jan"],
          ["lastName", "Kowalski"],
          ["apps", "timotime"],
          ["role.timotime", ROLE_1],
          ["scope.timotime", "unit:../admin"],
        ]),
      ),
    ).toMatchObject({ ok: false, field: "roleAssignments" });
  });
});
