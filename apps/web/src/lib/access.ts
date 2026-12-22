import {
  can,
  canDelegate,
  type GrantScope,
  type PermissionGrant,
  type PermissionSnapshot,
} from "@monorise-team/permissions";
import type { Entitlement, Role, RoleAssignment, Unit } from "@monorise-team/sdk";
import { productLabel } from "./products";
import { ROLES_ASSIGN_PERMISSION } from "./roles";
import { buildUnitTree } from "./units";

/** Zarządzanie strukturą firmy i przypisywaniem ludzi do jednostek. */
export const STRUCTURE_MANAGE_PERMISSION = "core.structure.manage";
/** Nadawanie i odbieranie dostępu do aplikacji firmy. */
export const APP_ACCESS_MANAGE_PERMISSION = "core.app_access.manage";

export interface CurrentSnapshotInput {
  accountId: string;
  organizationId: string;
  isOwner: boolean;
  assignments: readonly RoleAssignment[];
  roles: readonly Role[];
  units: readonly Pick<Unit, "id" | "parentId">[];
}

export interface InvitationUnitOption {
  id: string;
  name: string;
  depth: number;
}

export interface InvitationRoleOption {
  id: string;
  name: string;
  description: string | null;
  scopes: {
    organization: boolean;
    unitIds: string[];
  };
}

export interface InvitationAppOption {
  product: string;
  name: string;
  roles: InvitationRoleOption[];
}

export interface InvitationOptions {
  units: InvitationUnitOption[];
  apps: InvitationAppOption[];
  /** `null`, gdy osoba może włączać aplikacje w całej firmie; inaczej lista aktywnych jednostek. */
  appUnitIds: string[] | null;
  /** Nazwy wszystkich aktywnych jednostek (przydatne, gdy rola ma zakres szerszy niż sekcja „Dział”). */
  unitNames: Record<string, string>;
}

/**
 * Buduje migawkę uprawnień zalogowanej osoby z danych już wczytanych przez stronę.
 * Portal używa jej tylko do ukrywania niemożliwych wyborów; ostatecznie zawsze decyduje Core.
 */
export function currentSnapshot(input: CurrentSnapshotInput): PermissionSnapshot {
  const rolesById = new Map<string, Role>();
  for (const role of input.roles) {
    if (role.archivedAt === null) {
      rolesById.set(role.id, role);
    }
  }

  const products = new Set<string>(["core"]);
  const grants: PermissionGrant[] = [];

  for (const assignment of input.assignments) {
    if (assignment.accountId !== input.accountId) continue;
    const role = rolesById.get(assignment.roleId);
    if (!role) continue;

    let scope: GrantScope | null = null;
    if (assignment.scopeType === "ORGANIZATION") {
      scope = { type: "ORGANIZATION" };
    } else if (assignment.scopeType === "UNIT" && assignment.scopeId) {
      scope = { type: "UNIT", unitId: assignment.scopeId };
    } else if (assignment.scopeType === "RESOURCE" && assignment.scopeId && assignment.scopeId.trim().length > 0) {
      scope = { type: "RESOURCE", resourceId: assignment.scopeId };
    }
    if (!scope) continue;

    if (role.product) {
      products.add(role.product);
    }

    for (const permission of role.permissions) {
      grants.push({
        permission,
        scope,
        validFrom: assignment.validFrom,
        validUntil: assignment.validUntil,
      });
    }
  }

  return {
    accountId: input.accountId,
    organizationId: input.organizationId,
    authzRevision: 0,
    isOwner: input.isOwner,
    products: [...products],
    grants,
    units: input.units.map((unit) => ({ id: unit.id, parentId: unit.parentId })),
  };
}

function compareRoles(a: Pick<Role, "name" | "id">, b: Pick<Role, "name" | "id">): number {
  return a.name.localeCompare(b.name, "pl") || a.id.localeCompare(b.id);
}

/**
 * Wylicza dozwolone wybory dla jednoetapowego formularza zaproszenia.
 * Właściciel omija sprawdzanie `snapshot.products`, ponieważ `can`/`canDelegate` wymagają produktu w migawce.
 */
export function invitationOptions(
  snapshot: PermissionSnapshot,
  data: {
    units: readonly Unit[];
    roles: readonly Role[];
    entitlements: readonly Entitlement[];
  },
  options?: { readonly now?: Date },
): InvitationOptions {
  const activeUnits = data.units.filter((unit) => unit.status === "ACTIVE");
  const activeTree = buildUnitTree(activeUnits);
  const activeUnitIds = activeTree.map(({ unit }) => unit.id);
  const unitNames: Record<string, string> = {};
  for (const { unit } of activeTree) {
    unitNames[unit.id] = unit.name;
  }

  const activeProducts = [
    ...new Set(
      data.entitlements.filter((entitlement) => entitlement.isActive).map((entitlement) => entitlement.product),
    ),
  ].sort((a, b) => productLabel(a).localeCompare(productLabel(b), "pl"));

  const activeRoles = data.roles.filter((role) => role.archivedAt === null);

  if (snapshot.isOwner) {
    return {
      units: activeTree.map(({ unit, depth }) => ({ id: unit.id, name: unit.name, depth })),
      appUnitIds: null,
      unitNames,
      apps: activeProducts.map((product) => ({
        product,
        name: productLabel(product),
        roles: activeRoles
          .filter((role) => role.product === product)
          .sort(compareRoles)
          .map((role) => ({
            id: role.id,
            name: role.name,
            description: role.description,
            scopes: {
              organization: true,
              unitIds: [...activeUnitIds],
            },
          })),
      })),
    };
  }

  const checkOpts = options?.now ? { now: options.now } : undefined;
  const manageableUnits = activeUnits.filter((unit) =>
    can(snapshot, STRUCTURE_MANAGE_PERMISSION, { unitIds: [unit.id] }, checkOpts),
  );
  const units = buildUnitTree(manageableUnits).map(({ unit, depth }) => ({
    id: unit.id,
    name: unit.name,
    depth,
  }));

  const canManageAppsOrg = can(snapshot, APP_ACCESS_MANAGE_PERMISSION, {}, checkOpts);
  let appUnitIds: string[] | null;
  let canManageApps: boolean;
  if (canManageAppsOrg) {
    appUnitIds = null;
    canManageApps = true;
  } else {
    const allowedAppUnitIds = activeUnitIds.filter((unitId) =>
      can(snapshot, APP_ACCESS_MANAGE_PERMISSION, { unitIds: [unitId] }, checkOpts),
    );
    appUnitIds = allowedAppUnitIds;
    canManageApps = allowedAppUnitIds.length > 0;
  }

  if (!canManageApps) {
    return { units, apps: [], appUnitIds, unitNames };
  }

  const canAssignOrg = can(snapshot, ROLES_ASSIGN_PERMISSION, {}, checkOpts);
  const assignableUnitIds = activeUnitIds.filter((unitId) =>
    can(snapshot, ROLES_ASSIGN_PERMISSION, { unitIds: [unitId] }, checkOpts),
  );

  const apps: InvitationAppOption[] = activeProducts.map((product) => {
    const productRoles: InvitationRoleOption[] = [];
    for (const role of activeRoles) {
      if (role.product !== product) continue;
      const organization =
        canAssignOrg &&
        role.permissions.every((permission) => canDelegate(snapshot, permission, { type: "ORGANIZATION" }, checkOpts));
      const unitIds = assignableUnitIds.filter((unitId) =>
        role.permissions.every((permission) => canDelegate(snapshot, permission, { type: "UNIT", unitId }, checkOpts)),
      );
      if (organization || unitIds.length > 0) {
        productRoles.push({
          id: role.id,
          name: role.name,
          description: role.description,
          scopes: { organization, unitIds },
        });
      }
    }
    productRoles.sort(compareRoles);
    return {
      product,
      name: productLabel(product),
      roles: productRoles,
    };
  });

  return { units, apps, appUnitIds, unitNames };
}

/**
 * Czy osoba ma obecnie ważne przypisanie niezarchiwizowanej roli danego produktu.
 */
export function hasValidProductRole(
  assignments: readonly Pick<RoleAssignment, "roleId" | "validFrom" | "validUntil">[],
  rolesById: ReadonlyMap<string, Pick<Role, "product" | "archivedAt">>,
  product: string,
  now: Date = new Date(),
): boolean {
  const nowMs = now.getTime();
  return assignments.some((assignment) => {
    if (assignment.validFrom && Date.parse(assignment.validFrom) > nowMs) return false;
    if (assignment.validUntil && Date.parse(assignment.validUntil) <= nowMs) return false;
    const role = rolesById.get(assignment.roleId);
    return Boolean(role && role.archivedAt === null && role.product === product);
  });
}

/**
 * Dokąd wrócić po włączeniu albo odebraniu dostępu do aplikacji (tylko znane ścieżki). Czyta kopię żądania
 * przed sprawdzeniem sesji, więc treść, która nie jest formularzem, daje ścieżkę domyślną zamiast błędu.
 */
export async function appAccessReturnPath(request: Request): Promise<string> {
  const form = await request
    .clone()
    .formData()
    .catch(() => null);
  return form?.get("back") === "/employees" ? "/employees" : "/apps";
}
