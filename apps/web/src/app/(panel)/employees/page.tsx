import { can } from "@monorise-team/permissions";
import { paginate, type AppAccess, type RoleAssignment } from "@monorise-team/sdk";
import { Badge, Button, Card, CardTitle, EmptyState, TextField } from "@monorise-team/ui";
import { EmployeeApps } from "@/components/EmployeeApps";
import { IdempotencyField } from "@/components/IdempotencyField";
import { InviteForm } from "@/components/InviteForm";
import { LoadFailed, Notice } from "@/components/Notice";
import { PanelCardHeader } from "@/components/PanelCardHeader";
import { PersonDataRemoval, PersonDataRemovalStatus } from "@/components/PersonDataRemoval";
import { WorkScheduleEditor } from "@/components/WorkScheduleEditor";
import { APP_ACCESS_MANAGE_PERMISSION, currentSnapshot, hasValidProductRole, invitationOptions } from "@/lib/access";
import { dataRemovalOption, HR_PRODUCT, removalsByEmployee } from "@/lib/data-removal";
import {
  canResetEmployeeMfa,
  employeeAccountAction,
  employeeMfaView,
  shouldSuggestDeactivation,
} from "@/lib/employees";
import { invitationDeliveryView } from "@/lib/invitations";
import { productLabel } from "@/lib/products";
import {
  assignmentResourceUrl,
  assignmentScopeText,
  assignmentTitle,
  assignmentValidity,
  holdsPermission,
  ROLES_ASSIGN_PERMISSION,
  ROLES_MANAGE_PERMISSION,
  sortAssignmentsForPerson,
} from "@/lib/roles";
import { formatScheduleSummary, serializeWorkScheduleKey } from "@/lib/work-schedule";
import { config } from "@/server/config";
import { load, requirePageSession } from "@/server/page";

interface Props {
  searchParams: Promise<{ ok?: string; error?: string }>;
}

const EMPLOYEE_STATUS: Record<string, { label: string; tone: "success" | "neutral" | "warning" }> = {
  ACTIVE: { label: "pracuje", tone: "success" },
  FORMER: { label: "były pracownik", tone: "neutral" },
  ANONYMIZED: { label: "dane usunięte", tone: "neutral" },
};

const ACCOUNT_STATUS: Record<string, { label: string; tone: "warning" | "danger" }> = {
  DEACTIVATED: { label: "wyłączone", tone: "danger" },
};

const dateFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeZone: "Europe/Warsaw" });

async function collect<T>(items: AsyncIterable<T>): Promise<T[]> {
  const all: T[] = [];
  for await (const item of items) all.push(item);
  return all;
}

/**
 * Pracownicy: lista, edycja danych, wyłączanie i włączanie kont, stan i reset MFA (ADR-0117), oczekujące zaproszenia
 * (ponowne wysłanie, cofnięcie), zapraszanie nowych osób, role i dostęp każdej osoby
 * (także dostęp gościa do jednego projektu w produkcie, ADR-0109) oraz usunięcie danych osoby (ADR-0120).
 */
export default async function EmployeesPage({ searchParams }: Props) {
  const { ok, error } = await searchParams;
  const { core, session } = await requirePageSession();
  const [employees, invitations, me, assignments, roles, units, appAccess, entitlements, removals] = await Promise.all([
    load(() => core.listEmployees({ query: { limit: 100 } })),
    load(() => core.listInvitations({ query: { status: "PENDING", limit: 100 } })),
    load(() => core.getMe()),
    load(() => collect(paginate(core.listRoleAssignments, { query: { limit: 100 } }))),
    load(() => collect(paginate(core.listRoles, { query: { includeTemplates: true, limit: 100 } }))),
    load(() => collect(paginate(core.listUnits, { query: { limit: 100 } }))),
    load(() => collect(paginate(core.listAppAccess, { query: { limit: 100 } }))),
    load(() => collect(paginate(core.listEntitlements, { query: { limit: 100 } }))),
    load(() => collect(paginate(core.listDataRequests, { query: { limit: 100 } }))),
  ]);

  const canManageEmployees = invitations.ok;
  const companyDefaultSchedule = me.ok ? me.data.organization.defaultWorkSchedule : null;
  const companyDefaultKey = serializeWorkScheduleKey(companyDefaultSchedule);
  const pendingEmployees = new Set(invitations.ok ? invitations.data.items.map((item) => item.employeeId) : []);
  const currentPerson = me.ok
    ? { accountId: me.data.account.id, employeeId: me.data.employee.id }
    : { accountId: session.context.accountId, employeeId: session.context.employeeId };

  // Core pokazuje przypisania wszystkich osób tylko Ownerowi i osobom z `core.roles.assign` albo `core.roles.manage`
  const isOwner = me.ok && me.data.account.isOwner;
  const allAssignments = assignments.ok ? assignments.data : [];
  const allRoles = roles.ok ? roles.data : [];
  const allUnits = units.ok ? units.data : [];
  const allEntitlements = entitlements.ok ? entitlements.data : [];
  const snapshot = currentSnapshot({
    accountId: currentPerson.accountId,
    organizationId: me.ok ? me.data.organization.id : session.context.organizationId,
    isOwner,
    assignments: allAssignments,
    roles: allRoles,
    units: allUnits,
  });
  const inviteOptions = invitationOptions(snapshot, {
    units: allUnits,
    roles: allRoles,
    entitlements: allEntitlements,
  });
  const canAssignRoles =
    isOwner || holdsPermission(allAssignments, allRoles, currentPerson.accountId, ROLES_ASSIGN_PERMISSION);
  const canViewRoles =
    assignments.ok &&
    roles.ok &&
    (canAssignRoles || holdsPermission(allAssignments, allRoles, currentPerson.accountId, ROLES_MANAGE_PERMISSION));
  const canManageAppAccess = appAccess.ok && entitlements.ok && can(snapshot, APP_ACCESS_MANAGE_PERMISSION);
  const activeCompanyProducts = [
    ...new Set(allEntitlements.filter((item) => item.isActive).map((item) => item.product)),
  ].sort((a, b) => productLabel(a).localeCompare(productLabel(b), "pl"));
  // Core pokazuje zlecenia tym samym osobom, które mogą usuwać dane (właściciel, `core.employees.manage` w całej firmie)
  const removalByEmployee = removals.ok ? removalsByEmployee(removals.data) : null;
  const usesHiraHr = activeCompanyProducts.includes(HR_PRODUCT);
  const accessesByAccount = new Map<string, AppAccess[]>();
  for (const item of appAccess.ok ? appAccess.data : []) {
    if (item.status !== "ACTIVE") continue;
    const list = accessesByAccount.get(item.accountId) ?? [];
    list.push(item);
    accessesByAccount.set(item.accountId, list);
  }
  const rolesById = new Map(allRoles.map((role) => [role.id, role]));
  const roleNames = new Map(allRoles.map((role) => [role.id, role.name]));
  const unitNames = new Map(allUnits.map((unit) => [unit.id, unit.name]));
  const assignmentsByAccount = new Map<string, RoleAssignment[]>();
  for (const assignment of allAssignments) {
    const list = assignmentsByAccount.get(assignment.accountId) ?? [];
    list.push(assignment);
    assignmentsByAccount.set(assignment.accountId, list);
  }

  return (
    <>
      <h1 className="text-xl font-semibold text-text-primary">Pracownicy</h1>
      <Notice ok={ok} error={error} />

      {/* Bez prawa do zarządzania pracownikami (`core.employees.manage`) Core nie pokaże listy zaproszeń */}
      {canManageEmployees && (
        <Card id="zapros" className="scroll-mt-4 p-4">
          <PanelCardHeader>
            <CardTitle>Zaproś osobę</CardTitle>
          </PanelCardHeader>
          <p className="mb-3 text-sm text-text-secondary">
            Osoba dostanie e-mail z linkiem ważnym 7 dni i ustawi hasło. Adres musi być w zweryfikowanej domenie firmy.
          </p>
          <InviteForm
            options={inviteOptions}
            companyDefaultSchedule={companyDefaultSchedule}
            initialIdempotencyKey={crypto.randomUUID()}
          />
        </Card>
      )}

      <Card className="p-4">
        <PanelCardHeader>
          <CardTitle>Oczekujące zaproszenia</CardTitle>
        </PanelCardHeader>
        {!invitations.ok ? (
          <LoadFailed code={invitations.code} />
        ) : invitations.data.items.length === 0 ? (
          <p className="text-sm text-text-tertiary">Brak oczekujących zaproszeń.</p>
        ) : (
          <ul className="divide-y divide-border-primary">
            {invitations.data.items.map((invitation) => {
              const delivery = invitationDeliveryView(invitation.delivery);
              return (
                <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <div className="text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-text-primary">{invitation.email}</p>
                      {delivery && <Badge tone={delivery.tone}>{delivery.label}</Badge>}
                    </div>
                    <p className="text-text-tertiary">
                      {[`ważne do ${dateFormat.format(new Date(invitation.expiresAt))}`, delivery?.detail]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {delivery?.hint && <p className="mt-1 text-xs text-text-secondary">{delivery.hint}</p>}
                  </div>
                  <div className="flex gap-2">
                    <form method="post" action={`/api/invitations/${invitation.id}/resend`}>
                      <Button type="submit" variant="outline">
                        Wyślij ponownie
                      </Button>
                    </form>
                    <form method="post" action={`/api/invitations/${invitation.id}/revoke`}>
                      <Button type="submit" variant="ghost">
                        Cofnij
                      </Button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="p-4">
        <PanelCardHeader>
          <CardTitle>Lista pracowników</CardTitle>
        </PanelCardHeader>
        {!employees.ok ? (
          <LoadFailed code={employees.code} />
        ) : employees.data.items.length === 0 ? (
          <EmptyState title="Brak pracowników" description="Zaproś pierwszą osobę formularzem powyżej." />
        ) : (
          <ul className="divide-y divide-border-primary">
            {employees.data.items.map((employee) => {
              const status = EMPLOYEE_STATUS[employee.status] ?? { label: employee.status, tone: "neutral" as const };
              const accountStatus = employee.accountStatus ? ACCOUNT_STATUS[employee.accountStatus] : undefined;
              const accountAction = canManageEmployees ? employeeAccountAction(employee, currentPerson) : null;
              const mfa = employeeMfaView(employee);
              const canResetMfa = canResetEmployeeMfa(employee, currentPerson);
              const isRemoved = employee.status === "ANONYMIZED";
              const removalOption = removalByEmployee ? dataRemovalOption(employee, currentPerson, usesHiraHr) : null;
              const removal = isRemoved ? removalByEmployee?.get(employee.id) : undefined;
              const editKey = `${employee.firstName}|${employee.lastName}|${employee.jobTitle ?? ""}|${employee.workEmail ?? ""}|${serializeWorkScheduleKey(employee.workSchedule)}|${companyDefaultKey}`;
              const personAssignments = employee.accountId
                ? sortAssignmentsForPerson(assignmentsByAccount.get(employee.accountId) ?? [], roleNames)
                : [];
              const personAccesses = employee.accountId ? (accessesByAccount.get(employee.accountId) ?? []) : [];
              const validRoleProducts = new Set(
                personAccesses
                  .filter((item) => hasValidProductRole(personAssignments, rolesById, item.product))
                  .map((item) => item.product),
              );
              const showEmployeeApps =
                canManageAppAccess &&
                employee.accountId !== null &&
                !isRemoved &&
                (employee.accountStatus === "ACTIVE" || employee.accountStatus === "INVITED");
              return (
                <li key={employee.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="text-sm">
                    <p className="text-text-primary">
                      {employee.firstName} {employee.lastName}
                    </p>
                    {!isRemoved && (
                      <>
                        <p className="text-text-tertiary">
                          {[employee.workEmail, employee.jobTitle].filter(Boolean).join(" · ") || "bez adresu e-mail"}
                        </p>
                        <p className="text-xs text-text-tertiary">
                          Wymiar pracy: {formatScheduleSummary(employee.workSchedule)}
                        </p>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!isRemoved && !employee.accountId && <Badge tone="warning">bez konta</Badge>}
                    {!isRemoved && accountStatus && <Badge tone={accountStatus.tone}>{accountStatus.label}</Badge>}
                    {!isRemoved && mfa && <Badge tone={mfa.tone}>{mfa.label}</Badge>}
                    {pendingEmployees.has(employee.id) && <Badge tone="accent">zaproszenie wysłane</Badge>}
                    {shouldSuggestDeactivation(employee) && (
                      <Badge tone="warning">zatrudnienie zakończone — wyłącz konto</Badge>
                    )}
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>
                  {removal && <PersonDataRemovalStatus request={removal} />}
                  {/* Pracownik bez konta (np. dodany przez kadry): zaproszenie na jego adres */}
                  {canManageEmployees && !employee.accountId && employee.status === "ACTIVE" && (
                    <form method="post" action="/api/invitations" className="flex w-full flex-wrap items-end gap-2">
                      <IdempotencyField />
                      <input type="hidden" name="employeeId" value={employee.id} />
                      <TextField
                        name="email"
                        type="email"
                        size="sm"
                        label="E-mail do zaproszenia"
                        required
                        defaultValue={employee.workEmail ?? ""}
                        autoComplete="off"
                      />
                      <Button type="submit" variant="outline">
                        Zaproś
                      </Button>
                    </form>
                  )}
                  {showEmployeeApps && employee.accountId && (
                    <EmployeeApps
                      employeeName={`${employee.firstName} ${employee.lastName}`}
                      accountId={employee.accountId}
                      canGrantNew={employee.status === "ACTIVE"}
                      isSignedInOwner={isOwner && employee.accountId === currentPerson.accountId}
                      accesses={personAccesses}
                      activeCompanyProducts={activeCompanyProducts}
                      canViewRoles={canViewRoles}
                      validRoleProducts={validRoleProducts}
                    />
                  )}
                  {canViewRoles && employee.accountId && !isRemoved && (
                    <details className="w-full pt-1">
                      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-text-secondary hover:text-text-primary">
                        Role i dostęp ({personAssignments.length})
                        <span className="sr-only">
                          : {employee.firstName} {employee.lastName}
                        </span>
                      </summary>
                      {isOwner && employee.accountId === currentPerson.accountId ? (
                        <p className="mt-2 text-xs text-text-secondary">
                          Jesteś właścicielem firmy, więc masz wszystkie uprawnienia także bez ról.
                        </p>
                      ) : (
                        personAssignments.length === 0 && (
                          <p className="mt-2 text-xs text-text-tertiary">Ta osoba nie ma żadnej roli.</p>
                        )
                      )}
                      {personAssignments.length > 0 && (
                        <ul className="mt-2 divide-y divide-border-primary rounded-control border border-border-primary">
                          {personAssignments.map((assignment) => {
                            const role = rolesById.get(assignment.roleId);
                            const validity = assignmentValidity(assignment);
                            const resourceUrl = assignmentResourceUrl(assignment, role, config.productAppUrls);
                            return (
                              <li
                                key={assignment.id}
                                className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm"
                              >
                                <div>
                                  <p className="flex flex-wrap items-center gap-2 text-text-primary">
                                    {assignmentTitle(assignment, role, productLabel)}
                                    {validity?.expired && <Badge tone="neutral">wygasło</Badge>}
                                  </p>
                                  <p className="text-xs text-text-tertiary">
                                    {[assignmentScopeText(assignment, role, unitNames, productLabel), validity?.text]
                                      .filter(Boolean)
                                      .join(" · ")}
                                    {resourceUrl && role?.product && (
                                      <>
                                        {" · "}
                                        <a href={resourceUrl} className="text-text-secondary hover:underline">
                                          Otwórz w {productLabel(role.product)}
                                        </a>
                                      </>
                                    )}
                                  </p>
                                </div>
                                {canAssignRoles && (
                                  <form method="post" action={`/api/role-assignments/${assignment.id}/remove`}>
                                    <input type="hidden" name="back" value="/employees" />
                                    <Button type="submit" variant="ghost" size="sm">
                                      Odbierz
                                      <span className="sr-only">
                                        {" "}
                                        {assignmentTitle(assignment, role, productLabel)}: {employee.firstName}{" "}
                                        {employee.lastName}
                                      </span>
                                    </Button>
                                  </form>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </details>
                  )}
                  {canManageEmployees && !isRemoved && (
                    <details className="w-full pt-1">
                      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-text-secondary hover:text-text-primary">
                        Edytuj
                        <span className="sr-only">
                          {" "}
                          dane: {employee.firstName} {employee.lastName}
                        </span>
                      </summary>
                      <form
                        key={editKey}
                        method="post"
                        action={`/api/employees/${employee.id}`}
                        className="mt-3 grid gap-3 rounded-control border border-border-primary p-3 sm:grid-cols-2"
                      >
                        <TextField
                          name="firstName"
                          label="Imię"
                          size="sm"
                          required
                          maxLength={80}
                          defaultValue={employee.firstName}
                          autoComplete="off"
                        />
                        <TextField
                          name="lastName"
                          label="Nazwisko"
                          size="sm"
                          required
                          maxLength={80}
                          defaultValue={employee.lastName}
                          autoComplete="off"
                        />
                        <TextField
                          name="jobTitle"
                          label="Stanowisko"
                          size="sm"
                          maxLength={120}
                          defaultValue={employee.jobTitle ?? ""}
                          autoComplete="off"
                        />
                        {employee.accountId ? (
                          <div className="flex flex-col justify-center gap-0.5 text-sm">
                            <span className="text-xs font-medium text-text-secondary">Służbowy e-mail</span>
                            <span className="text-text-primary">{employee.workEmail ?? "brak"}</span>
                            <span className="text-xs text-text-tertiary">
                              Ten adres służy do logowania — nie można go zmienić w tym miejscu.
                            </span>
                          </div>
                        ) : (
                          <TextField
                            name="workEmail"
                            type="email"
                            label="Służbowy e-mail"
                            size="sm"
                            maxLength={254}
                            defaultValue={employee.workEmail ?? ""}
                            autoComplete="off"
                            hint="Adres w zweryfikowanej domenie firmy. Zostaw puste, żeby usunąć."
                          />
                        )}
                        <div className="sm:col-span-2">
                          <WorkScheduleEditor
                            variant="employee"
                            fieldPrefix="workSchedule"
                            legend="Wymiar pracy"
                            initialSchedule={employee.workSchedule}
                            companyDefaultSchedule={companyDefaultSchedule}
                          />
                        </div>
                        <Button type="submit" variant="primary" size="sm" className="self-start sm:col-span-2">
                          Zapisz dane
                        </Button>
                      </form>
                    </details>
                  )}
                  {accountAction === "deactivate" && (
                    <details className="w-full pt-1">
                      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-danger hover:underline">
                        Wyłącz konto
                        <span className="sr-only">
                          : {employee.firstName} {employee.lastName}
                        </span>
                      </summary>
                      <form
                        method="post"
                        action={`/api/employees/${employee.id}/deactivate`}
                        className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-primary p-3"
                      >
                        <IdempotencyField />
                        <p className="text-xs text-text-secondary">
                          Czy na pewno? Osoba nie zaloguje się do aplikacji Monorise, dopóki nie włączysz konta.
                          {removalByEmployee && " Gdy konto jest wyłączone, możesz też usunąć jej dane."}
                        </p>
                        <Button type="submit" variant="danger" size="sm">
                          Wyłącz konto
                        </Button>
                      </form>
                    </details>
                  )}
                  {canResetMfa && (
                    <details className="w-full pt-1">
                      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-text-secondary hover:text-text-primary">
                        Zresetuj MFA
                        <span className="sr-only">
                          : {employee.firstName} {employee.lastName}
                        </span>
                      </summary>
                      <form
                        method="post"
                        action={`/api/employees/${employee.id}/mfa-reset`}
                        className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-primary p-3"
                      >
                        <IdempotencyField />
                        <p className="max-w-prose text-xs text-text-secondary">
                          Na przykład gdy osoba zgubiła telefon i kody zapasowe. Usuniemy jej aplikację z kodami, klucze
                          dostępu, kody zapasowe i zaufane urządzenia. Dostanie e-mail i przy następnym logowaniu ustawi
                          drugi składnik od nowa.
                        </p>
                        <Button type="submit" variant="danger" size="sm">
                          Zresetuj MFA
                        </Button>
                      </form>
                    </details>
                  )}
                  {accountAction === "reactivate" && (
                    <form method="post" action={`/api/employees/${employee.id}/reactivate`} className="w-full pt-1">
                      <IdempotencyField />
                      <Button type="submit" variant="outline" size="sm">
                        Włącz konto
                        <span className="sr-only">
                          : {employee.firstName} {employee.lastName}
                        </span>
                      </Button>
                    </form>
                  )}
                  {removalOption && (
                    <PersonDataRemoval employee={employee} option={removalOption} usesHiraHr={usesHiraHr} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
