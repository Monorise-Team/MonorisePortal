import { describe, expect, it } from "vitest";
import { isId } from "../src/lib/ids";
import type { Role, RoleAssignment } from "@monorise-team/sdk";
import {
  assignmentResourceUrl,
  assignmentScopeText,
  assignmentTitle,
  assignmentValidity,
  holdsPermission,
  parseScope,
  roleArea,
  roleAssignmentReturnPath,
  selectedPermissions,
  sortAssignmentsForPerson,
} from "../src/lib/roles";

const UNIT = "01936f4e-1000-7000-8000-000000000001";
const PROJECT = "01a24c43-ce1e-743c-a1b3-578db7c5b88c";
const ACCOUNT = "01936f4e-1000-7000-8000-000000000002";
const label = (key: string) => ({ kivotasks: "KivoTasks" })[key] ?? key;

const assignment = (overrides: Partial<RoleAssignment>): RoleAssignment => ({
  id: "01936f4e-1000-7000-8000-00000000a001",
  accountId: ACCOUNT,
  roleId: "01936f4e-1000-7000-8000-00000000b001",
  scopeType: "ORGANIZATION",
  scopeId: null,
  validFrom: null,
  validUntil: null,
  grantedByAccountId: ACCOUNT,
  createdAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

const role = (overrides: Partial<Role>): Role => ({
  id: "01936f4e-1000-7000-8000-00000000b001",
  key: null,
  name: "Administrator",
  description: null,
  product: null,
  permissions: [],
  isTemplate: true,
  archivedAt: null,
  copiedFromRoleId: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

describe("role w Portalu", () => {
  it("rozpoznaje zakres: cała firma albo jednostka, inaczej null", () => {
    expect(parseScope("org")).toEqual({ scopeType: "ORGANIZATION", scopeId: null });
    expect(parseScope(`unit:${UNIT}`)).toEqual({ scopeType: "UNIT", scopeId: UNIT });
    expect(parseScope("unit:")).toBeNull();
    expect(parseScope("unit:../../admin")).toBeNull();
    expect(parseScope(undefined)).toBeNull();
  });

  it("bierze zaznaczone uprawnienia bez powtórzeń i pustych wartości", () => {
    const form = new FormData();
    for (const value of ["timotime.entries.read", "", "timotime.entries.approve", "timotime.entries.read"]) {
      form.append("permissions", value);
    }
    expect(selectedPermissions(form)).toEqual(["timotime.entries.approve", "timotime.entries.read"]);
    expect(selectedPermissions(new FormData())).toEqual([]);
  });

  it("przepuszcza do adresu powrotu tylko UUID", () => {
    expect(isId(UNIT)).toBe(true);
    expect(isId("//zly.example")).toBe(false);
    expect(isId(undefined)).toBe(false);
  });

  it("opisuje pochodzenie roli", () => {
    expect(roleArea({ product: null }, (key) => key)).toBe("Monorise (firma i ludzie)");
    expect(roleArea({ product: "timotime" }, () => "TimoTime")).toBe("TimoTime");
  });

  it("opisuje dostęp gościa do projektu KivoTasks i prowadzi do projektu (ADR-0109)", () => {
    const guest = role({ name: "Gość", product: "kivotasks" });
    const grant = assignment({ scopeType: "RESOURCE", scopeId: `project:${PROJECT}` });
    expect(assignmentTitle(grant, guest, label)).toBe("Gość · KivoTasks · projekt");
    expect(assignmentScopeText(grant, guest, new Map(), label)).toBe("tylko jeden projekt w KivoTasks");
    expect(assignmentResourceUrl(grant, guest, { kivotasks: "https://kivotasks.example/" })).toBe(
      `https://kivotasks.example/projects/${PROJECT}`,
    );
    // Nieznany rodzaj zasobu albo zły identyfikator: bez odnośnika
    const odd = assignment({ scopeType: "RESOURCE", scopeId: "project:../admin" });
    expect(assignmentTitle(odd, guest, label)).toBe("Gość · KivoTasks · zasób");
    expect(assignmentResourceUrl(odd, guest, { kivotasks: "https://kivotasks.example" })).toBeNull();
    // Role firmy i jednostki bez zmian
    expect(assignmentTitle(assignment({}), role({}), label)).toBe("Administrator · Monorise (firma i ludzie)");
    expect(
      assignmentScopeText(assignment({ scopeType: "UNIT", scopeId: UNIT }), role({}), new Map([[UNIT, "MAG"]]), label),
    ).toBe("w jednostce: MAG");
  });

  it("pokazuje termin przypisania jako datę i oznacza wygasłe", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");
    expect(assignmentValidity(assignment({ validUntil: "2027-03-31T23:59:59.000Z" }), now)).toEqual({
      text: "do 31.03.2027",
      expired: false,
    });
    expect(assignmentValidity(assignment({ validUntil: "2026-12-01T23:59:59.000Z" }), now)).toEqual({
      text: "wygasło 01.12.2026",
      expired: true,
    });
    expect(assignmentValidity(assignment({}), now)).toBeNull();
  });

  it("sprawdza aktywne uprawnienie osoby, sortuje jej role i wybiera bezpieczny powrót", () => {
    const admin = role({ permissions: ["core.roles.assign"] });
    const now = new Date("2026-12-09T12:00:00.000Z");
    expect(holdsPermission([assignment({})], [admin], ACCOUNT, "core.roles.assign", now)).toBe(true);
    expect(
      holdsPermission(
        [assignment({ validUntil: "2026-12-01T00:00:00.000Z" })],
        [admin],
        ACCOUNT,
        "core.roles.assign",
        now,
      ),
    ).toBe(false);
    expect(
      holdsPermission(
        [assignment({})],
        [{ ...admin, archivedAt: "2026-12-02T00:00:00.000Z" }],
        ACCOUNT,
        "core.roles.assign",
        now,
      ),
    ).toBe(false);

    const sorted = sortAssignmentsForPerson(
      [
        assignment({ id: "c", scopeType: "RESOURCE", scopeId: `project:${PROJECT}` }),
        assignment({ id: "b", scopeType: "UNIT", scopeId: UNIT }),
        assignment({ id: "a" }),
      ],
      new Map(),
    );
    expect(sorted.map((item) => item.scopeType)).toEqual(["ORGANIZATION", "UNIT", "RESOURCE"]);

    const toEmployees = new FormData();
    toEmployees.set("back", "/employees");
    expect(roleAssignmentReturnPath(toEmployees)).toBe("/employees");
    const elsewhere = new FormData();
    elsewhere.set("back", "https://zly.example");
    expect(roleAssignmentReturnPath(elsewhere)).toBe("/roles");
    elsewhere.set("roleId", UNIT);
    expect(roleAssignmentReturnPath(elsewhere)).toBe(`/roles/${UNIT}`);
  });
});
