import type { Entitlement, Role, RoleAssignment, Unit } from "@monorise-team/sdk";
import { describe, expect, it } from "vitest";
import { appAccessReturnPath, currentSnapshot, hasValidProductRole, invitationOptions } from "../src/lib/access";

const ORG_ID = "01936f4e-0000-7000-8000-000000000001";
const ACCOUNT_ID = "01936f4e-0000-7000-8000-000000000002";
const OTHER_ACCOUNT_ID = "01936f4e-0000-7000-8000-000000000003";

const UNIT_ROOT = "01936f4e-1000-7000-8000-000000000001";
const UNIT_CHILD = "01936f4e-1000-7000-8000-000000000002";
const UNIT_OTHER = "01936f4e-1000-7000-8000-000000000003";
const UNIT_ARCHIVED = "01936f4e-1000-7000-8000-000000000004";

const ROLE_CORE_MANAGER = "01936f4e-2000-7000-8000-000000000001";
const ROLE_TT_USER = "01936f4e-2000-7000-8000-000000000002";
const ROLE_TT_ADMIN = "01936f4e-2000-7000-8000-000000000003";
const ROLE_TT_ARCHIVED = "01936f4e-2000-7000-8000-000000000004";
const ROLE_KIVO_USER = "01936f4e-2000-7000-8000-000000000005";

const unit = (overrides: Partial<Unit> & Pick<Unit, "id" | "name">): Unit => ({
  parentId: null,
  type: "DEPARTMENT",
  status: "ACTIVE",
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

const role = (overrides: Partial<Role> & Pick<Role, "id" | "name">): Role => ({
  key: null,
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

const assignment = (overrides: Partial<RoleAssignment> & Pick<RoleAssignment, "roleId">): RoleAssignment => ({
  id: "01936f4e-3000-7000-8000-000000000001",
  accountId: ACCOUNT_ID,
  scopeType: "ORGANIZATION",
  scopeId: null,
  validFrom: null,
  validUntil: null,
  grantedByAccountId: OTHER_ACCOUNT_ID,
  createdAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

const entitlement = (overrides: Partial<Entitlement> & Pick<Entitlement, "product">): Entitlement => ({
  id: "01936f4e-4000-7000-8000-000000000001",
  status: "ACTIVE",
  isActive: true,
  sourceType: "CONTRACT",
  planId: null,
  startsAt: "2026-01-01T00:00:00.000Z",
  endsAt: null,
  suspendedReason: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const baseUnits: Unit[] = [
  unit({ id: UNIT_ROOT, name: "Magazyn" }),
  unit({ id: UNIT_CHILD, name: "Wysyłka", parentId: UNIT_ROOT, type: "TEAM" }),
  unit({ id: UNIT_OTHER, name: "Sprzedaż" }),
  unit({ id: UNIT_ARCHIVED, name: "Stary dział", status: "ARCHIVED" }),
];

const baseRoles: Role[] = [
  role({
    id: ROLE_CORE_MANAGER,
    name: "Kierownik działu",
    product: null,
    permissions: ["core.structure.manage", "core.app_access.manage", "core.roles.assign"],
  }),
  role({
    id: ROLE_TT_USER,
    name: "Pracownik",
    product: "timotime",
    description: "Zapisuje własny czas pracy.",
    permissions: ["timotime.entries.read"],
  }),
  role({
    id: ROLE_TT_ADMIN,
    name: "Administrator",
    product: "timotime",
    permissions: ["timotime.entries.read", "timotime.settings.manage"],
  }),
  role({
    id: ROLE_TT_ARCHIVED,
    name: "Stara rola",
    product: "timotime",
    permissions: ["timotime.entries.read"],
    archivedAt: "2026-11-01T00:00:00.000Z",
  }),
  role({
    id: ROLE_KIVO_USER,
    name: "Członek",
    product: "kivotasks",
    permissions: ["kivotasks.tasks.read"],
  }),
];

const baseEntitlements: Entitlement[] = [
  entitlement({ product: "timotime" }),
  entitlement({
    id: "01936f4e-4000-7000-8000-000000000002",
    product: "kivotasks",
    isActive: false,
    status: "SUSPENDED",
  }),
];

describe("uprawnienia i opcje formularza zaproszenia", () => {
  it("właściciel dostaje wszystkie aktywne jednostki, aktywne aplikacje i role w pełnym zakresie", () => {
    const snapshot = currentSnapshot({
      accountId: ACCOUNT_ID,
      organizationId: ORG_ID,
      isOwner: true,
      assignments: [],
      roles: baseRoles,
      units: baseUnits,
    });

    const opts = invitationOptions(snapshot, {
      units: baseUnits,
      roles: baseRoles,
      entitlements: baseEntitlements,
    });

    expect(opts.appUnitIds).toBeNull();
    expect(opts.units).toEqual([
      { id: UNIT_ROOT, name: "Magazyn", depth: 0 },
      { id: UNIT_CHILD, name: "Wysyłka", depth: 1 },
      { id: UNIT_OTHER, name: "Sprzedaż", depth: 0 },
    ]);
    expect(opts.apps).toHaveLength(1);
    expect(opts.apps[0]!.product).toBe("timotime");
    expect(opts.apps[0]!.roles.map((item) => item.name)).toEqual(["Administrator", "Pracownik"]);
    expect(opts.apps[0]!.roles[0]!.scopes).toEqual({
      organization: true,
      unitIds: [UNIT_ROOT, UNIT_CHILD, UNIT_OTHER],
    });
  });

  it("kierownik jednostki dostaje tylko swoje poddrzewo, właściwe appUnitIds i role do delegowania", () => {
    const snapshot = currentSnapshot({
      accountId: ACCOUNT_ID,
      organizationId: ORG_ID,
      isOwner: false,
      assignments: [
        assignment({
          id: "01936f4e-3000-7000-8000-000000000011",
          roleId: ROLE_CORE_MANAGER,
          scopeType: "UNIT",
          scopeId: UNIT_ROOT,
        }),
        assignment({
          id: "01936f4e-3000-7000-8000-000000000012",
          roleId: ROLE_TT_USER,
          scopeType: "UNIT",
          scopeId: UNIT_ROOT,
        }),
        // Przypisanie innej osoby nie może wpłynąć na migawkę
        assignment({
          id: "01936f4e-3000-7000-8000-000000000013",
          accountId: OTHER_ACCOUNT_ID,
          roleId: ROLE_TT_ADMIN,
          scopeType: "ORGANIZATION",
        }),
      ],
      roles: baseRoles,
      units: baseUnits,
    });

    const opts = invitationOptions(snapshot, {
      units: baseUnits,
      roles: baseRoles,
      entitlements: baseEntitlements,
    });

    expect(opts.units).toEqual([
      { id: UNIT_ROOT, name: "Magazyn", depth: 0 },
      { id: UNIT_CHILD, name: "Wysyłka", depth: 1 },
    ]);
    expect(opts.appUnitIds).toEqual([UNIT_ROOT, UNIT_CHILD]);
    expect(opts.apps).toHaveLength(1);
    expect(opts.apps[0]!.roles).toEqual([
      {
        id: ROLE_TT_USER,
        name: "Pracownik",
        description: "Zapisuje własny czas pracy.",
        scopes: {
          organization: false,
          unitIds: [UNIT_ROOT, UNIT_CHILD],
        },
      },
    ]);
  });

  it("wygasłe lub przyszłe przypisanie nie daje żadnych uprawnień", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const snapshot = currentSnapshot({
      accountId: ACCOUNT_ID,
      organizationId: ORG_ID,
      isOwner: false,
      assignments: [
        assignment({
          id: "01936f4e-3000-7000-8000-000000000021",
          roleId: ROLE_CORE_MANAGER,
          validUntil: "2026-12-01T00:00:00.000Z",
        }),
        assignment({
          id: "01936f4e-3000-7000-8000-000000000022",
          roleId: ROLE_TT_USER,
          validFrom: "2026-12-20T00:00:00.000Z",
        }),
      ],
      roles: baseRoles,
      units: baseUnits,
    });

    const opts = invitationOptions(
      snapshot,
      { units: baseUnits, roles: baseRoles, entitlements: baseEntitlements },
      { now },
    );

    expect(opts.units).toEqual([]);
    expect(opts.appUnitIds).toEqual([]);
    expect(opts.apps).toEqual([]);
  });

  it("wykrywa ważną rolę produktu i bezpieczną ścieżkę powrotu z dostępu do aplikacji", async () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    const rolesById = new Map(baseRoles.map((item) => [item.id, item]));

    expect(hasValidProductRole([assignment({ roleId: ROLE_TT_USER })], rolesById, "timotime", now)).toBe(true);
    expect(
      hasValidProductRole(
        [assignment({ roleId: ROLE_TT_USER, validUntil: "2026-12-01T00:00:00.000Z" })],
        rolesById,
        "timotime",
        now,
      ),
    ).toBe(false);
    expect(hasValidProductRole([assignment({ roleId: ROLE_TT_ARCHIVED })], rolesById, "timotime", now)).toBe(false);
    expect(hasValidProductRole([assignment({ roleId: ROLE_KIVO_USER })], rolesById, "timotime", now)).toBe(false);

    const returnPath = (body: BodyInit) =>
      appAccessReturnPath(new Request("http://portal.localhost:3400/api/app-access", { method: "POST", body }));
    expect(await returnPath(new URLSearchParams({ back: "/employees" }))).toBe("/employees");
    expect(await returnPath(new URLSearchParams({ back: "https://zly.example" }))).toBe("/apps");
    expect(await returnPath(new URLSearchParams())).toBe("/apps");
    expect(await returnPath("to nie jest formularz")).toBe("/apps");
  });
});
