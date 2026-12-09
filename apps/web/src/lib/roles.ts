import type { Role, RoleAssignment } from "@monorise-team/sdk";
import { isId } from "./ids";

/** Przypisywanie i odbieranie ról (Core pokazuje wtedy przypisania wszystkich osób). */
export const ROLES_ASSIGN_PERMISSION = "core.roles.assign";
/** Zarządzanie rolami (Core pokazuje wtedy przypisania wszystkich osób, ale bez odbierania). */
export const ROLES_MANAGE_PERMISSION = "core.roles.manage";

/** Skąd pochodzi rola: Core (firma i ludzie) albo produkt. */
export function roleArea(role: Pick<Role, "product">, productLabel: (key: string) => string): string {
  return role.product ? productLabel(role.product) : "Monorise (firma i ludzie)";
}

/** Uprawnienia zaznaczone w formularzu: bez powtórzeń, w stałej kolejności (Core sprawdza, czy istnieją). */
export function selectedPermissions(form: FormData): string[] {
  const picked = form
    .getAll("permissions")
    .filter((value): value is string => typeof value === "string" && value !== "");
  return [...new Set(picked)].sort();
}

/** Zakres przypisania z pola formularza: `org` albo `unit:<id>`; inna wartość: `null`. */
export function parseScope(
  value: string | undefined,
): { scopeType: "ORGANIZATION" | "UNIT"; scopeId: string | null } | null {
  if (value === "org") return { scopeType: "ORGANIZATION", scopeId: null };
  const unitId = value?.startsWith("unit:") ? value.slice("unit:".length) : "";
  return isId(unitId) ? { scopeType: "UNIT", scopeId: unitId } : null;
}

/**
 * Zasoby produktów, które Portal umie nazwać i otworzyć (zakres `RESOURCE`, ADR-0109).
 * Produkt zapisuje w `scopeId` rodzaj i identyfikator, np. `project:<id>` w KivoTasks.
 */
const PRODUCT_RESOURCES: Readonly<
  Record<string, Readonly<Record<string, { label: string; path: (id: string) => string }>>>
> = {
  kivotasks: { project: { label: "projekt", path: (id) => `/projects/${id}` } },
};

/** Rodzaj zasobu i ścieżka w aplikacji produktu; nieznany rodzaj albo zły identyfikator: „zasób” bez ścieżki. */
export function productResource(
  product: string | null,
  scopeId: string | null,
): { label: string; path: string | null } {
  const separator = scopeId?.indexOf(":") ?? -1;
  const kind = scopeId && separator > 0 ? scopeId.slice(0, separator) : "";
  const id = scopeId && separator > 0 ? scopeId.slice(separator + 1) : "";
  const known = product ? PRODUCT_RESOURCES[product]?.[kind] : undefined;
  return known && isId(id) ? { label: known.label, path: known.path(id) } : { label: "zasób", path: null };
}

/** Gdzie obowiązuje przypisanie: „w całej firmie”, „w jednostce: …” albo „tylko jeden projekt w KivoTasks”. */
export function assignmentScopeText(
  assignment: Pick<RoleAssignment, "scopeType" | "scopeId">,
  role: Pick<Role, "product"> | undefined,
  unitNames: ReadonlyMap<string, string>,
  productLabel: (key: string) => string,
): string {
  if (assignment.scopeType === "ORGANIZATION") return "w całej firmie";
  if (assignment.scopeType === "UNIT") return `w jednostce: ${unitNames.get(assignment.scopeId ?? "") ?? "nieznana"}`;
  const product = role?.product ?? null;
  const resource = productResource(product, assignment.scopeId);
  return product ? `tylko jeden ${resource.label} w ${productLabel(product)}` : `tylko jeden ${resource.label}`;
}

/** Nazwa przypisania na liście ról osoby, np. „Administrator · Monorise (firma i ludzie)” albo „Gość · KivoTasks · projekt”. */
export function assignmentTitle(
  assignment: Pick<RoleAssignment, "scopeType" | "scopeId">,
  role: Pick<Role, "name" | "product"> | undefined,
  productLabel: (key: string) => string,
): string {
  if (!role) return "Nieznana rola";
  if (assignment.scopeType === "RESOURCE" && role.product) {
    return `${role.name} · ${productLabel(role.product)} · ${productResource(role.product, assignment.scopeId).label}`;
  }
  return `${role.name} · ${roleArea(role, productLabel)}`;
}

/** Pełny adres zasobu w aplikacji produktu (np. projekt w KivoTasks) albo `null`, gdy Portal go nie zna. */
export function assignmentResourceUrl(
  assignment: Pick<RoleAssignment, "scopeType" | "scopeId">,
  role: Pick<Role, "product"> | undefined,
  appUrls: Readonly<Record<string, string>>,
): string | null {
  if (assignment.scopeType !== "RESOURCE" || !role?.product) return null;
  const base = appUrls[role.product];
  const { path } = productResource(role.product, assignment.scopeId);
  return base && path ? `${base.replace(/\/+$/, "")}${path}` : null;
}

// Produkt zapisuje termin jako koniec wybranego dnia w UTC (KivoTasks: `…T23:59:59Z`), więc datę pokazujemy w UTC
const validityDate = new Intl.DateTimeFormat("pl-PL", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/** Termin przypisania: „do 31.03.2027”, „od …”, „wygasło 31.03.2027” albo `null` bez terminów. */
export function assignmentValidity(
  assignment: Pick<RoleAssignment, "validFrom" | "validUntil">,
  now: Date = new Date(),
): { text: string; expired: boolean } | null {
  const until = assignment.validUntil ? new Date(assignment.validUntil) : null;
  const from = assignment.validFrom ? new Date(assignment.validFrom) : null;
  if (until && !Number.isNaN(until.getTime())) {
    const expired = until.getTime() <= now.getTime();
    return { text: `${expired ? "wygasło" : "do"} ${validityDate.format(until)}`, expired };
  }
  if (from && !Number.isNaN(from.getTime()) && from.getTime() > now.getTime()) {
    return { text: `od ${validityDate.format(from)}`, expired: false };
  }
  return null;
}

/**
 * Czy konto ma aktywne uprawnienie w dowolnym zakresie (przypisanie obowiązuje teraz, rola nie jest zarchiwizowana).
 * Portal tylko ukrywa przyciski; ostatecznie decyduje Core.
 */
export function holdsPermission(
  assignments: readonly RoleAssignment[],
  roles: readonly Role[],
  accountId: string,
  permission: string,
  now: Date = new Date(),
): boolean {
  const rolesById = new Map(roles.map((role) => [role.id, role]));
  const nowMs = now.getTime();
  return assignments.some((assignment) => {
    if (assignment.accountId !== accountId) return false;
    if (assignment.validFrom && Date.parse(assignment.validFrom) > nowMs) return false;
    if (assignment.validUntil && Date.parse(assignment.validUntil) <= nowMs) return false;
    const role = rolesById.get(assignment.roleId);
    return Boolean(role && role.archivedAt === null && role.permissions.includes(permission));
  });
}

const SCOPE_ORDER: Readonly<Record<string, number>> = { ORGANIZATION: 0, UNIT: 1, RESOURCE: 2 };

/** Przypisania jednej osoby w stałej kolejności: cała firma, jednostki, pojedyncze zasoby, potem nazwa roli. */
export function sortAssignmentsForPerson<T extends Pick<RoleAssignment, "scopeType" | "roleId" | "id">>(
  assignments: readonly T[],
  roleNames: ReadonlyMap<string, string>,
): T[] {
  return [...assignments].sort(
    (a, b) =>
      (SCOPE_ORDER[a.scopeType] ?? 3) - (SCOPE_ORDER[b.scopeType] ?? 3) ||
      (roleNames.get(a.roleId) ?? "").localeCompare(roleNames.get(b.roleId) ?? "", "pl") ||
      a.id.localeCompare(b.id),
  );
}

/** Dokąd wrócić po odebraniu roli: lista pracowników, strona roli albo lista ról (tylko znane ścieżki). */
export function roleAssignmentReturnPath(form: FormData): string {
  if (form.get("back") === "/employees") return "/employees";
  const roleId = form.get("roleId");
  return isId(roleId) ? `/roles/${roleId}` : "/roles";
}
