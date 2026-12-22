import { PRODUCT_NAME_REGEX } from "@monorise-team/permissions";
import type { CreateInvitation } from "@monorise-team/sdk";
import { isId } from "./ids";
import { parseScope } from "./roles";
import { parseWorkScheduleForm } from "./work-schedule";

export type InvitationFormResult =
  | { readonly ok: true; readonly body: CreateInvitation }
  | { readonly ok: false; readonly field: string; readonly detail?: string };

const trimmedField = (form: FormData, name: string): string | undefined => {
  const value = form.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
};

/**
 * Zamienia `FormData` formularza zaproszenia na ciało `POST /core/v1/invitations`.
 * Wysyła tylko wypełnione sekcje, dzięki czemu podstawowe zaproszenie ma dokładnie takie samo ciało jak dotąd.
 */
export function parseInvitationForm(form: FormData): InvitationFormResult {
  const email = trimmedField(form, "email");
  if (!email) return { ok: false, field: "email" };

  const employeeId = trimmedField(form, "employeeId");
  if (employeeId) {
    if (!isId(employeeId)) return { ok: false, field: "employeeId" };
    return { ok: true, body: { email, employeeId } };
  }

  const firstName = trimmedField(form, "firstName");
  if (!firstName) return { ok: false, field: "firstName" };

  const lastName = trimmedField(form, "lastName");
  if (!lastName) return { ok: false, field: "lastName" };

  const body: CreateInvitation = { email, firstName, lastName };

  const unitIds: string[] = [];
  const seenUnits = new Set<string>();
  for (const raw of form.getAll("unitIds")) {
    if (typeof raw !== "string") {
      return { ok: false, field: "unitIds", detail: "Wybrano nieprawidłową jednostkę." };
    }
    const unitId = raw.trim();
    if (!isId(unitId)) {
      return { ok: false, field: "unitIds", detail: "Wybrano nieprawidłową jednostkę." };
    }
    if (!seenUnits.has(unitId)) {
      seenUnits.add(unitId);
      unitIds.push(unitId);
    }
  }
  if (unitIds.length > 0) {
    body.unitIds = unitIds;
  }

  const parsedSchedule = parseWorkScheduleForm(form, "workSchedule");
  if (parsedSchedule.present) {
    if (!parsedSchedule.ok) {
      return { ok: false, field: "workSchedule", detail: parsedSchedule.error };
    }
    if (parsedSchedule.value !== null) {
      body.workSchedule = parsedSchedule.value;
    }
  }

  const apps: string[] = [];
  const seenApps = new Set<string>();
  for (const raw of form.getAll("apps")) {
    if (typeof raw !== "string") {
      return { ok: false, field: "apps", detail: "Wybrano nieprawidłową aplikację." };
    }
    const product = raw.trim();
    if (!PRODUCT_NAME_REGEX.test(product) || product === "core") {
      return { ok: false, field: "apps", detail: "Wybrano nieprawidłową aplikację." };
    }
    if (!seenApps.has(product)) {
      seenApps.add(product);
      apps.push(product);
    }
  }
  if (apps.length > 0) {
    body.apps = apps;
  }

  const roleAssignments: NonNullable<CreateInvitation["roleAssignments"]> = [];
  const seenAssignments = new Set<string>();
  for (const product of apps) {
    const rawRole = form.get(`role.${product}`);
    if (rawRole === null) continue;
    if (typeof rawRole !== "string") {
      return { ok: false, field: "roleAssignments", detail: "Wybrano nieprawidłową rolę." };
    }
    const roleId = rawRole.trim();
    if (!roleId) continue;
    if (!isId(roleId)) {
      return { ok: false, field: "roleAssignments", detail: "Wybrano nieprawidłową rolę." };
    }

    const rawScope = form.get(`scope.${product}`);
    const scope = parseScope(typeof rawScope === "string" ? rawScope.trim() : undefined);
    if (!scope) {
      return { ok: false, field: "roleAssignments", detail: "Wybierz zakres dla wybranej roli." };
    }

    const key = `${roleId}|${scope.scopeType}|${scope.scopeId ?? ""}`;
    if (!seenAssignments.has(key)) {
      seenAssignments.add(key);
      roleAssignments.push({ roleId, scopeType: scope.scopeType, scopeId: scope.scopeId });
    }
  }
  if (roleAssignments.length > 0) {
    body.roleAssignments = roleAssignments;
  }

  return { ok: true, body };
}
