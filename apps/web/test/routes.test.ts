import { AuthError, type AuthContext } from "@monorise-team/auth";
import type { Authenticated, Session, WithAuthOptions } from "@monorise-team/auth/next";
import { CoreApiError, CoreApiUnavailableError, type CoreClient } from "@monorise-team/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_DETAIL_COOKIE } from "@/server/form";

vi.mock("server-only", () => ({}));

const authState = { unauthenticated: false, viaBearer: false };

const fakeContext: AuthContext = {
  accountId: "01936f4e-8a1b-7c3d-9e2f-000000000001",
  organizationId: "01936f4e-8a1b-7c3d-9e2f-000000000002",
  employeeId: "01936f4e-8a1b-7c3d-9e2f-000000000003",
  sessionId: "01936f4e-8a1b-7c3d-9e2f-000000000004",
  authzRevision: 1,
  methods: ["pwd"],
  mfa: false,
  clientId: "monorise-portal",
  scopes: ["openid"],
  expiresAt: new Date("2026-12-01T00:00:00.000Z"),
};

const fakeSession: Session = {
  context: fakeContext,
  profile: { email: "anna@acme.test", name: "Anna Nowak" },
  expiresAt: fakeContext.expiresAt,
  mfa: false,
  accessToken: async () => "fake-access-token",
  setCookies: [],
};

const fakeCore = {
  createInvitation: vi.fn(),
  resendInvitation: vi.fn(),
  revokeInvitation: vi.fn(),
  updateEmployee: vi.fn(),
  deactivateEmployee: vi.fn(),
  resetEmployeeMfa: vi.fn(),
  anonymizeEmployee: vi.fn(),
  reactivateEmployee: vi.fn(),
  updateOrganization: vi.fn(),
  addOrganizationDomain: vi.fn(),
  verifyOrganizationDomain: vi.fn(),
  setPrimaryOrganizationDomain: vi.fn(),
  deleteOrganizationDomain: vi.fn(),
  createOrganizationDayOff: vi.fn(),
  deleteOrganizationDayOff: vi.fn(),
  transferOrganizationOwner: vi.fn(),
  setOrganizationMfaRequirement: vi.fn(),
  createUnit: vi.fn(),
  updateUnit: vi.fn(),
  putUnitMember: vi.fn(),
  deleteUnitMember: vi.fn(),
  createRole: vi.fn(),
  updateRole: vi.fn(),
  archiveRole: vi.fn(),
  createRoleAssignment: vi.fn(),
  deleteRoleAssignment: vi.fn(),
  grantAppAccess: vi.fn(),
  revokeAppAccess: vi.fn(),
  updateMyNotificationPreference: vi.fn(),
  createDataExport: vi.fn(),
  createDataExportDownload: vi.fn(),
  updateBillingProfile: vi.fn(),
  createInvoiceDownload: vi.fn(),
  createSupportAccessGrant: vi.fn(),
  revokeSupportAccessGrant: vi.fn(),
};

vi.mock("@/server/auth", () => ({
  getAuth: () => ({
    withAuth: async (
      request: Request,
      handler: (auth: Authenticated) => Response | Promise<Response>,
      options?: WithAuthOptions,
    ) => {
      try {
        if (authState.unauthenticated) throw new AuthError("UNAUTHENTICATED", "Brak sesji");
        const auth: Authenticated = authState.viaBearer
          ? { via: "bearer", session: null, context: fakeContext, setCookies: [] }
          : { via: "session", session: fakeSession, context: fakeContext, setCookies: [] };
        return await handler(auth);
      } catch (error) {
        if (options?.onError) return await options.onError(error, request);
        throw error;
      }
    },
  }),
}));

vi.mock("@/server/core", () => ({
  coreFor: () => fakeCore as unknown as CoreClient,
}));

import { POST as revokeAppAccessPost } from "@/app/api/app-access/[appAccessId]/revoke/route";
import { POST as grantAppAccessPost } from "@/app/api/app-access/route";
import { POST as downloadInvoicePost } from "@/app/api/billing/invoices/[invoiceId]/files/[file]/download/route";
import { POST as updateBillingProfilePost } from "@/app/api/billing/profile/route";
import { POST as anonymizeEmployeePost } from "@/app/api/employees/[employeeId]/anonymize/route";
import { POST as deactivateEmployeePost } from "@/app/api/employees/[employeeId]/deactivate/route";
import { POST as resetEmployeeMfaPost } from "@/app/api/employees/[employeeId]/mfa-reset/route";
import { POST as reactivateEmployeePost } from "@/app/api/employees/[employeeId]/reactivate/route";
import { POST as updateEmployeePost } from "@/app/api/employees/[employeeId]/route";
import { POST as resendInvitationPost } from "@/app/api/invitations/[invitationId]/resend/route";
import { POST as revokeInvitationPost } from "@/app/api/invitations/[invitationId]/revoke/route";
import { POST as createInvitationPost } from "@/app/api/invitations/route";
import {
  POST as updateNotificationPreferencePost,
  PUT as updateNotificationPreferencePut,
} from "@/app/api/notifications/[category]/route";
import { POST as downloadDataExportPost } from "@/app/api/organization/data-exports/[exportId]/files/[fileId]/download/route";
import { POST as createDataExportPost } from "@/app/api/organization/data-exports/route";
import { POST as deleteDayOffPost } from "@/app/api/organization/days-off/[dayOffId]/delete/route";
import { POST as createDayOffPost } from "@/app/api/organization/days-off/route";
import { POST as deleteDomainPost } from "@/app/api/organization/domains/[domainId]/delete/route";
import { POST as setPrimaryDomainPost } from "@/app/api/organization/domains/[domainId]/primary/route";
import { POST as verifyDomainPost } from "@/app/api/organization/domains/[domainId]/verify/route";
import { POST as addDomainPost } from "@/app/api/organization/domains/route";
import { POST as setMfaRequirementPost } from "@/app/api/organization/mfa-requirement/route";
import { POST as transferOwnerPost } from "@/app/api/organization/owner/route";
import { POST as updateOrganizationPost } from "@/app/api/organization/route";
import { POST as revokeSupportAccessPost } from "@/app/api/organization/support-access/[grantId]/revoke/route";
import { POST as grantSupportAccessPost } from "@/app/api/organization/support-access/route";
import { POST as removeRoleAssignmentPost } from "@/app/api/role-assignments/[assignmentId]/remove/route";
import { POST as createRoleAssignmentPost } from "@/app/api/role-assignments/route";
import { POST as archiveRolePost } from "@/app/api/roles/[roleId]/archive/route";
import { POST as updateRolePost } from "@/app/api/roles/[roleId]/route";
import { POST as createRolePost } from "@/app/api/roles/route";
import { POST as archiveUnitPost } from "@/app/api/units/[unitId]/archive/route";
import { POST as removeUnitMemberPost } from "@/app/api/units/[unitId]/members/[employeeId]/remove/route";
import { POST as putUnitMemberPost } from "@/app/api/units/[unitId]/members/route";
import { POST as updateUnitPost } from "@/app/api/units/[unitId]/route";
import { POST as createUnitPost } from "@/app/api/units/route";

const UUID_1 = "01936f4e-1000-7000-8000-000000000001";
const UUID_2 = "01936f4e-1000-7000-8000-000000000002";
const UUID_3 = "01936f4e-1000-7000-8000-000000000003";

const formOf = (entries: Array<[string, string]> | Record<string, string>) => {
  const form = new FormData();
  const list = Array.isArray(entries) ? entries : Object.entries(entries);
  for (const [key, value] of list) form.append(key, value);
  return form;
};

const post = (path: string, body: FormData = new FormData()) =>
  new Request(`http://portal.localhost:3400${path}`, { method: "POST", body });

const coreError = (code: string, message: string, status = 409) =>
  new CoreApiError({ status, code, message, details: [], requestId: "req-1" });

function expectRedirect(
  response: Response,
  expectedPath: string,
  expectedQuery: Record<string, string>,
  expectedDetail?: string,
) {
  expect(response.status).toBe(303);
  const location = new URL(response.headers.get("Location") ?? "");
  expect(location.pathname).toBe(expectedPath);
  expect(Object.fromEntries(location.searchParams.entries())).toEqual(expectedQuery);

  const cookie = response.headers.get("Set-Cookie") ?? "";
  if (expectedDetail) {
    expect(cookie).toContain(`${ERROR_DETAIL_COOKIE}=${encodeURIComponent(expectedDetail)}`);
    expect(cookie).toContain("Max-Age=30");
  } else {
    expect(cookie).toContain(`${ERROR_DETAIL_COOKIE}=;`);
    expect(cookie).toContain("Max-Age=0");
  }
}

beforeEach(() => {
  authState.unauthenticated = false;
  authState.viaBearer = false;
  vi.clearAllMocks();
  for (const fn of Object.values(fakeCore)) fn.mockResolvedValue(undefined);
});

describe("trasy formularzy Portalu", () => {
  describe("wspólne zachowanie formAction", () => {
    it("bez sesji przekierowuje na logowanie z returnTo", async () => {
      authState.unauthenticated = true;
      const res = await createUnitPost(post("/api/units", formOf({ name: "Kraków", type: "TEAM" })));
      expectRedirect(res, "/api/auth/sign-in", { returnTo: "/structure" });
      expect(fakeCore.createUnit).not.toHaveBeenCalled();
    });

    it("sesja inna niż ciasteczko (bearer) przekierowuje na logowanie", async () => {
      authState.viaBearer = true;
      const res = await grantAppAccessPost(post("/api/app-access", formOf({ accountId: UUID_1, product: "timotime" })));
      expectRedirect(res, "/api/auth/sign-in", { returnTo: "/apps" });
      expect(fakeCore.grantAppAccess).not.toHaveBeenCalled();
    });

    it("odmowa CoreApiError UNAUTHENTICATED przekierowuje na logowanie", async () => {
      fakeCore.createUnit.mockRejectedValueOnce(coreError("UNAUTHENTICATED", "Sesja wygasła", 401));
      const res = await createUnitPost(post("/api/units", formOf({ name: "Kraków", type: "TEAM" })));
      expectRedirect(res, "/api/auth/sign-in", { returnTo: "/structure" });
    });

    it("niedostępność CoreApiUnavailableError wraca z ?error=UNAVAILABLE", async () => {
      fakeCore.grantAppAccess.mockRejectedValueOnce(new CoreApiUnavailableError("Connection refused"));
      const res = await grantAppAccessPost(post("/api/app-access", formOf({ accountId: UUID_1, product: "timotime" })));
      expectRedirect(res, "/apps", { error: "UNAVAILABLE" });
    });

    it("nieprawidłowy identyfikator w ścieżce wraca na listę zamiast wstawiać go do adresu", async () => {
      fakeCore.updateUnit.mockRejectedValueOnce(coreError("NOT_FOUND", "Brak jednostki", 404));
      const unitRes = await updateUnitPost(post("/api/units/..%2Fx", formOf({ name: "Nowa" })), {
        params: Promise.resolve({ unitId: "../x" }),
      });
      expectRedirect(unitRes, "/structure", { error: "NOT_FOUND" }, "Brak jednostki");
      expect(unitRes.headers.get("Location")).not.toContain("../x");

      fakeCore.archiveRole.mockRejectedValueOnce(coreError("NOT_FOUND", "Brak roli", 404));
      const roleRes = await archiveRolePost(post("/api/roles/..%2Fx/archive"), {
        params: Promise.resolve({ roleId: "../x" }),
      });
      expectRedirect(roleRes, "/roles", { error: "NOT_FOUND" }, "Brak roli");
      expect(roleRes.headers.get("Location")).not.toContain("../x");
    });
  });

  describe("POST /api/organization", () => {
    it("zapisuje nową nazwę firmy i wraca z komunikatem sukcesu", async () => {
      const res = await updateOrganizationPost(post("/api/organization", formOf({ name: "Acme Europe" })));
      expect(fakeCore.updateOrganization).toHaveBeenCalledWith({ body: { name: "Acme Europe" } });
      expectRedirect(res, "/", { ok: "organization-updated" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca pustą nazwę bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await updateOrganizationPost(post("/api/organization", formOf({ name: "Acme Europe" })));
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/" });

      authState.unauthenticated = false;
      const blank = await updateOrganizationPost(post("/api/organization", formOf({ name: "   " })));
      expectRedirect(blank, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.updateOrganization).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 422 i 403 na przekierowanie z komunikatem z Core", async () => {
      const validationMsg = "Nazwa firmy musi mieć co najmniej 2 znaki";
      fakeCore.updateOrganization.mockRejectedValueOnce(coreError("VALIDATION_FAILED", validationMsg, 422));
      const invalid = await updateOrganizationPost(post("/api/organization", formOf({ name: "A" })));
      expectRedirect(invalid, "/", { error: "VALIDATION_FAILED" }, validationMsg);

      const deniedMsg = "Brak uprawnień do zarządzania firmą";
      fakeCore.updateOrganization.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await updateOrganizationPost(post("/api/organization", formOf({ name: "Acme Europe" })));
      expectRedirect(denied, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });

    it("zapisuje strefę czasową i domyślny wymiar pracy firmy (własny, pusty i null)", async () => {
      const custom = await updateOrganizationPost(
        post(
          "/api/organization",
          formOf({
            timeZone: "Europe/Berlin",
            defaultWorkScheduleMode: "custom",
            "defaultWorkSchedule.day.1": "8",
            "defaultWorkSchedule.day.2": "8",
            "defaultWorkSchedule.day.3": "8",
            "defaultWorkSchedule.day.4": "8",
            "defaultWorkSchedule.day.5": "7,5",
          }),
        ),
      );
      expect(fakeCore.updateOrganization).toHaveBeenCalledWith({
        body: {
          timeZone: "Europe/Berlin",
          defaultWorkSchedule: { 1: 480, 2: 480, 3: 480, 4: 480, 5: 450 },
        },
      });
      expectRedirect(custom, "/", { ok: "organization-work-settings-updated" });

      const cleared = await updateOrganizationPost(
        post("/api/organization", formOf({ timeZone: "UTC", defaultWorkScheduleMode: "custom" })),
      );
      expect(fakeCore.updateOrganization).toHaveBeenLastCalledWith({
        body: { timeZone: "UTC", defaultWorkSchedule: {} },
      });
      expectRedirect(cleared, "/", { ok: "organization-work-settings-updated" });

      const none = await updateOrganizationPost(
        post("/api/organization", formOf({ timeZone: "Europe/Warsaw", defaultWorkScheduleMode: "null" })),
      );
      expect(fakeCore.updateOrganization).toHaveBeenLastCalledWith({
        body: { timeZone: "Europe/Warsaw", defaultWorkSchedule: null },
      });
      expectRedirect(none, "/", { ok: "organization-work-settings-updated" });
    });

    it("odrzuca błędny domyślny wymiar pracy bez pytania Core i przekazuje 422 oraz 403 z Core", async () => {
      const emptyForm = await updateOrganizationPost(post("/api/organization", new FormData()));
      expectRedirect(emptyForm, "/", { error: "VALIDATION_FAILED" });

      const badHours = await updateOrganizationPost(
        post(
          "/api/organization",
          formOf({
            timeZone: "Europe/Warsaw",
            defaultWorkScheduleMode: "custom",
            "defaultWorkSchedule.day.1": "25",
          }),
        ),
      );
      expectRedirect(
        badHours,
        "/",
        { error: "VALIDATION_FAILED" },
        "Poniedziałek: Liczba godzin w jednym dniu musi być od 0 do 24.",
      );
      expect(fakeCore.updateOrganization).not.toHaveBeenCalled();

      fakeCore.updateOrganization.mockRejectedValueOnce(
        new CoreApiError({
          status: 422,
          code: "VALIDATION_FAILED",
          message: "Błąd walidacji",
          details: [{ field: "timeZone", message: "Nieznana strefa czasowa IANA." }],
          requestId: "req-tz",
        }),
      );
      const invalidTz = await updateOrganizationPost(
        post("/api/organization", formOf({ timeZone: "Mars/Olympus", defaultWorkScheduleMode: "null" })),
      );
      expectRedirect(invalidTz, "/", { error: "VALIDATION_FAILED" }, "Strefa czasowa: Nieznana strefa czasowa IANA.");

      const deniedMsg = "Brak uprawnień do zarządzania firmą";
      fakeCore.updateOrganization.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await updateOrganizationPost(
        post("/api/organization", formOf({ timeZone: "Europe/London", defaultWorkScheduleMode: "null" })),
      );
      expectRedirect(denied, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/organization/domains", () => {
    it("dodaje domenę z przekazaniem Idempotency-Key i wraca z komunikatem sukcesu", async () => {
      const res = await addDomainPost(
        post("/api/organization/domains", formOf({ domain: "acme.eu", idempotencyKey: UUID_1 })),
      );
      expect(fakeCore.addOrganizationDomain).toHaveBeenCalledWith({
        body: { domain: "acme.eu" },
        headers: { "Idempotency-Key": UUID_1 },
      });
      expectRedirect(res, "/", { ok: "domain-added" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca pustą domenę bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await addDomainPost(post("/api/organization/domains", formOf({ domain: "acme.eu" })));
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/" });

      authState.unauthenticated = false;
      const empty = await addDomainPost(post("/api/organization/domains", formOf({ domain: "  " })));
      expectRedirect(empty, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.addOrganizationDomain).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 409, 422 i 403 na przekierowanie z komunikatem z Core", async () => {
      const conflictMsg = "Ta domena jest już przypisana do firmy";
      fakeCore.addOrganizationDomain.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await addDomainPost(post("/api/organization/domains", formOf({ domain: "acme.eu" })));
      expectRedirect(conflict, "/", { error: "CONFLICT" }, conflictMsg);

      const freeDomainMsg = "Darmowe domeny pocztowe nie mogą należeć do firmy";
      fakeCore.addOrganizationDomain.mockRejectedValueOnce(coreError("EMAIL_DOMAIN_NOT_ALLOWED", freeDomainMsg, 422));
      const freeDomain = await addDomainPost(post("/api/organization/domains", formOf({ domain: "gmail.com" })));
      expectRedirect(freeDomain, "/", { error: "EMAIL_DOMAIN_NOT_ALLOWED" }, freeDomainMsg);

      const deniedMsg = "Brak uprawnień do zarządzania domenami firmy";
      fakeCore.addOrganizationDomain.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await addDomainPost(post("/api/organization/domains", formOf({ domain: "acme.eu" })));
      expectRedirect(denied, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/organization/domains/[domainId]/verify", () => {
    it("weryfikuje domenę przez DNS bez pola trustLocally i przekazuje Idempotency-Key", async () => {
      const res = await verifyDomainPost(
        post(`/api/organization/domains/${UUID_1}/verify`, formOf({ idempotencyKey: UUID_2 })),
        { params: Promise.resolve({ domainId: UUID_1 }) },
      );
      expect(fakeCore.verifyOrganizationDomain).toHaveBeenCalledWith({
        path: { domainId: UUID_1 },
        body: {},
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(res, "/", { ok: "domain-verified" });
    });

    it("przekazuje trustLocally tylko wtedy, gdy pole trustLocally=1 jest obecne", async () => {
      const trusted = await verifyDomainPost(
        post(`/api/organization/domains/${UUID_1}/verify`, formOf({ trustLocally: "1", idempotencyKey: UUID_3 })),
        { params: Promise.resolve({ domainId: UUID_1 }) },
      );
      expect(fakeCore.verifyOrganizationDomain).toHaveBeenCalledWith({
        path: { domainId: UUID_1 },
        body: { trustLocally: true },
        headers: { "Idempotency-Key": UUID_3 },
      });
      expectRedirect(trusted, "/", { ok: "domain-verified" });

      const otherValue = await verifyDomainPost(
        post(`/api/organization/domains/${UUID_1}/verify`, formOf({ trustLocally: "0", idempotencyKey: UUID_2 })),
        { params: Promise.resolve({ domainId: UUID_1 }) },
      );
      expect(fakeCore.verifyOrganizationDomain).toHaveBeenLastCalledWith({
        path: { domainId: UUID_1 },
        body: {},
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(otherValue, "/", { ok: "domain-verified" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca złe domainId bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await verifyDomainPost(post(`/api/organization/domains/${UUID_1}/verify`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/" });

      authState.unauthenticated = false;
      const badId = await verifyDomainPost(post("/api/organization/domains/not-a-uuid/verify"), {
        params: Promise.resolve({ domainId: "not-a-uuid" }),
      });
      expectRedirect(badId, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.verifyOrganizationDomain).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 422, 409 i 403 na przekierowanie z komunikatem z Core", async () => {
      const dnsMsg = "Nie znaleziono oczekiwanego rekordu TXT w DNS";
      fakeCore.verifyOrganizationDomain.mockRejectedValueOnce(coreError("VALIDATION_FAILED", dnsMsg, 422));
      const noTxt = await verifyDomainPost(post(`/api/organization/domains/${UUID_1}/verify`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(noTxt, "/", { error: "VALIDATION_FAILED" }, dnsMsg);

      const conflictMsg = "Ta domena została już zweryfikowana przez inną firmę";
      fakeCore.verifyOrganizationDomain.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await verifyDomainPost(post(`/api/organization/domains/${UUID_1}/verify`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(conflict, "/", { error: "CONFLICT" }, conflictMsg);

      const deniedMsg = "Potwierdzenie bez DNS działa tylko lokalnie";
      fakeCore.verifyOrganizationDomain.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await verifyDomainPost(
        post(`/api/organization/domains/${UUID_1}/verify`, formOf({ trustLocally: "1" })),
        { params: Promise.resolve({ domainId: UUID_1 }) },
      );
      expectRedirect(denied, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/organization/domains/[domainId]/primary", () => {
    it("ustawia domenę jako główną i wraca z komunikatem sukcesu", async () => {
      const res = await setPrimaryDomainPost(post(`/api/organization/domains/${UUID_1}/primary`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expect(fakeCore.setPrimaryOrganizationDomain).toHaveBeenCalledWith({ path: { domainId: UUID_1 } });
      expectRedirect(res, "/", { ok: "domain-primary-changed" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca złe domainId bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await setPrimaryDomainPost(post(`/api/organization/domains/${UUID_1}/primary`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/" });

      authState.unauthenticated = false;
      const badId = await setPrimaryDomainPost(post("/api/organization/domains/not-a-uuid/primary"), {
        params: Promise.resolve({ domainId: "not-a-uuid" }),
      });
      expectRedirect(badId, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.setPrimaryOrganizationDomain).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 409, 422 i 403 na przekierowanie z komunikatem z Core", async () => {
      const conflictMsg = "Główną domeną firmy może być wyłącznie zweryfikowana domena";
      fakeCore.setPrimaryOrganizationDomain.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await setPrimaryDomainPost(post(`/api/organization/domains/${UUID_1}/primary`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(conflict, "/", { error: "CONFLICT" }, conflictMsg);

      const validationMsg = "Nieprawidłowy identyfikator domeny";
      fakeCore.setPrimaryOrganizationDomain.mockRejectedValueOnce(coreError("VALIDATION_FAILED", validationMsg, 422));
      const invalid = await setPrimaryDomainPost(post(`/api/organization/domains/${UUID_1}/primary`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(invalid, "/", { error: "VALIDATION_FAILED" }, validationMsg);

      const deniedMsg = "Brak uprawnień do zarządzania firmą";
      fakeCore.setPrimaryOrganizationDomain.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await setPrimaryDomainPost(post(`/api/organization/domains/${UUID_1}/primary`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(denied, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/organization/domains/[domainId]/delete", () => {
    it("usuwa domenę przez deleteOrganizationDomain i wraca z komunikatem sukcesu", async () => {
      const res = await deleteDomainPost(post(`/api/organization/domains/${UUID_1}/delete`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expect(fakeCore.deleteOrganizationDomain).toHaveBeenCalledWith({ path: { domainId: UUID_1 } });
      expectRedirect(res, "/", { ok: "domain-deleted" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca złe domainId bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await deleteDomainPost(post(`/api/organization/domains/${UUID_1}/delete`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/" });

      authState.unauthenticated = false;
      const badId = await deleteDomainPost(post("/api/organization/domains/not-a-uuid/delete"), {
        params: Promise.resolve({ domainId: "not-a-uuid" }),
      });
      expectRedirect(badId, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.deleteOrganizationDomain).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 409, 422 i 403 na przekierowanie z komunikatem z Core", async () => {
      const conflictMsg =
        "Nie można usunąć domeny, ponieważ jest używana przez konta, pracowników lub oczekujące zaproszenia w firmie";
      fakeCore.deleteOrganizationDomain.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await deleteDomainPost(post(`/api/organization/domains/${UUID_1}/delete`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(conflict, "/", { error: "CONFLICT" }, conflictMsg);

      const validationMsg = "Nieprawidłowy identyfikator domeny";
      fakeCore.deleteOrganizationDomain.mockRejectedValueOnce(coreError("VALIDATION_FAILED", validationMsg, 422));
      const invalid = await deleteDomainPost(post(`/api/organization/domains/${UUID_1}/delete`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(invalid, "/", { error: "VALIDATION_FAILED" }, validationMsg);

      const deniedMsg = "Brak uprawnień do zarządzania firmą";
      fakeCore.deleteOrganizationDomain.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await deleteDomainPost(post(`/api/organization/domains/${UUID_1}/delete`), {
        params: Promise.resolve({ domainId: UUID_1 }),
      });
      expectRedirect(denied, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/organization/mfa-requirement", () => {
    it("włącza i wyłącza wymóg MFA od wszystkich", async () => {
      const on = await setMfaRequirementPost(
        post("/api/organization/mfa-requirement", formOf({ requiredForAll: "true" })),
      );
      expect(fakeCore.setOrganizationMfaRequirement).toHaveBeenCalledWith({ body: { requiredForAll: true } });
      expectRedirect(on, "/", { ok: "mfa-required-on" });

      const off = await setMfaRequirementPost(
        post("/api/organization/mfa-requirement", formOf({ requiredForAll: "false" })),
      );
      expect(fakeCore.setOrganizationMfaRequirement).toHaveBeenLastCalledWith({ body: { requiredForAll: false } });
      expectRedirect(off, "/", { ok: "mfa-required-off" });
    });

    it("odrzuca brakującą albo inną wartość bez pytania Core", async () => {
      const missing = await setMfaRequirementPost(post("/api/organization/mfa-requirement", formOf({})));
      expectRedirect(missing, "/", { error: "VALIDATION_FAILED" });
      const wrong = await setMfaRequirementPost(
        post("/api/organization/mfa-requirement", formOf({ requiredForAll: "tak" })),
      );
      expectRedirect(wrong, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.setOrganizationMfaRequirement).not.toHaveBeenCalled();
    });

    it("przekazuje odmowę Core, gdy pyta ktoś inny niż właściciel", async () => {
      const deniedMsg = "Wymóg MFA od wszystkich zmienia tylko właściciel firmy";
      fakeCore.setOrganizationMfaRequirement.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const res = await setMfaRequirementPost(
        post("/api/organization/mfa-requirement", formOf({ requiredForAll: "true" })),
      );
      expectRedirect(res, "/", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/organization/owner", () => {
    it("przekazuje rolę właściciela po potwierdzeniu", async () => {
      const res = await transferOwnerPost(
        post("/api/organization/owner", formOf({ accountId: UUID_1, confirm: "on" })),
      );
      expect(fakeCore.transferOrganizationOwner).toHaveBeenCalledWith({ body: { accountId: UUID_1 } });
      expectRedirect(res, "/", { ok: "owner-transferred" });
    });

    it("wymaga zaznaczenia potwierdzenia i pola accountId", async () => {
      const noConfirm = await transferOwnerPost(post("/api/organization/owner", formOf({ accountId: UUID_1 })));
      expectRedirect(noConfirm, "/", { error: "VALIDATION_FAILED" });

      const noAccount = await transferOwnerPost(post("/api/organization/owner", formOf({ confirm: "on" })));
      expectRedirect(noAccount, "/", { error: "VALIDATION_FAILED" });
      expect(fakeCore.transferOrganizationOwner).not.toHaveBeenCalled();
    });

    it("przekazuje odmowę Core z powodem w ciasteczku", async () => {
      fakeCore.transferOrganizationOwner.mockRejectedValueOnce(
        coreError("PERMISSION_DENIED", "Tylko właściciel może przekazać tę rolę", 403),
      );
      const res = await transferOwnerPost(
        post("/api/organization/owner", formOf({ accountId: UUID_1, confirm: "on" })),
      );
      expectRedirect(res, "/", { error: "PERMISSION_DENIED" }, "Tylko właściciel może przekazać tę rolę");
    });
  });

  describe("POST /api/invitations", () => {
    it("wysyła zaproszenie dla nowej osoby (email, imię, nazwisko) z kluczem idempotentności", async () => {
      const res = await createInvitationPost(
        post(
          "/api/invitations",
          formOf({ email: "anna@acme.test", firstName: "Anna", lastName: "Nowak", idempotencyKey: UUID_3 }),
        ),
      );
      expect(fakeCore.createInvitation).toHaveBeenCalledWith({
        body: { email: "anna@acme.test", firstName: "Anna", lastName: "Nowak" },
        headers: { "Idempotency-Key": UUID_3 },
      });
      expectRedirect(res, "/employees", { ok: "invited" });
    });

    it("wysyła zaproszenie dla istniejącego pracownika bez konta (email, employeeId)", async () => {
      const res = await createInvitationPost(
        post("/api/invitations", formOf({ email: "anna@acme.test", employeeId: UUID_1 })),
      );
      expect(fakeCore.createInvitation).toHaveBeenCalledWith({
        body: { email: "anna@acme.test", employeeId: UUID_1 },
        headers: { "Idempotency-Key": expect.any(String) },
      });
      expectRedirect(res, "/employees", { ok: "invited" });
    });

    it("zwraca VALIDATION_FAILED przy braku wymaganego pola bez pytania Core", async () => {
      const noEmail = await createInvitationPost(
        post("/api/invitations", formOf({ firstName: "Anna", lastName: "Nowak" })),
      );
      expectRedirect(noEmail, "/employees", { error: "VALIDATION_FAILED" });

      const noLastName = await createInvitationPost(
        post("/api/invitations", formOf({ email: "anna@acme.test", firstName: "Anna" })),
      );
      expectRedirect(noLastName, "/employees", { error: "VALIDATION_FAILED" });
      expect(fakeCore.createInvitation).not.toHaveBeenCalled();
    });

    it("przekazuje odmowę Core z powodem", async () => {
      fakeCore.createInvitation.mockRejectedValueOnce(
        coreError("EMAIL_DOMAIN_NOT_ALLOWED", "Domena nie jest zweryfikowana", 422),
      );
      const res = await createInvitationPost(
        post("/api/invitations", formOf({ email: "anna@obca.test", firstName: "Anna", lastName: "Nowak" })),
      );
      expectRedirect(res, "/employees", { error: "EMAIL_DOMAIN_NOT_ALLOWED" }, "Domena nie jest zweryfikowana");
    });

    it("przekazuje pełne ciało jednoetapowego zaproszenia do Core", async () => {
      const res = await createInvitationPost(
        post(
          "/api/invitations",
          formOf([
            ["email", "jan@acme.test"],
            ["firstName", "Jan"],
            ["lastName", "Kowalski"],
            ["idempotencyKey", UUID_3],
            ["unitIds", UUID_1],
            ["workScheduleMode", "custom"],
            ["workSchedule.day.1", "8"],
            ["apps", "timotime"],
            ["role.timotime", UUID_2],
            ["scope.timotime", `unit:${UUID_1}`],
          ]),
        ),
      );
      expect(fakeCore.createInvitation).toHaveBeenCalledWith({
        body: {
          email: "jan@acme.test",
          firstName: "Jan",
          lastName: "Kowalski",
          unitIds: [UUID_1],
          workSchedule: { 1: 480 },
          apps: ["timotime"],
          roleAssignments: [{ roleId: UUID_2, scopeType: "UNIT", scopeId: UUID_1 }],
        },
        headers: { "Idempotency-Key": UUID_3 },
      });
      expectRedirect(res, "/employees", { ok: "invited" });
    });

    it("zwraca JSON przy Accept: application/json dla sukcesu, błędów Core i braku sesji", async () => {
      const jsonPost = (body: FormData) =>
        new Request("http://portal.localhost:3400/api/invitations", {
          method: "POST",
          headers: { Accept: "application/json" },
          body,
        });

      const okRes = await createInvitationPost(
        jsonPost(formOf({ email: "jan@acme.test", firstName: "Jan", lastName: "Kowalski", idempotencyKey: UUID_3 })),
      );
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get("Set-Cookie")).toBeNull();
      await expect(okRes.json()).resolves.toEqual({ ok: true, location: "/employees?ok=invited" });

      fakeCore.createInvitation.mockRejectedValueOnce(
        new CoreApiError({
          status: 403,
          code: "PERMISSION_DENIED",
          message: "Brak uprawnień",
          details: [{ field: "roleAssignments", message: "Nie możesz nadać tej roli w wybranym zakresie." }],
          requestId: "req-2",
        }),
      );
      const errRes = await createInvitationPost(
        jsonPost(formOf({ email: "jan@acme.test", firstName: "Jan", lastName: "Kowalski" })),
      );
      expect(errRes.status).toBe(403);
      expect(errRes.headers.get("Set-Cookie")).toBeNull();
      await expect(errRes.json()).resolves.toEqual({
        ok: false,
        error: "PERMISSION_DENIED",
        message: "Role: Nie możesz nadać tej roli w wybranym zakresie.",
      });

      authState.unauthenticated = true;
      const unauthRes = await createInvitationPost(
        jsonPost(formOf({ email: "jan@acme.test", firstName: "Jan", lastName: "Kowalski" })),
      );
      expect(unauthRes.status).toBe(401);
      await expect(unauthRes.json()).resolves.toEqual({
        ok: false,
        error: "UNAUTHENTICATED",
        message: "Sesja wygasła. Zaloguj się ponownie.",
        location: "/api/auth/sign-in?returnTo=%2Femployees",
      });
    });
  });

  describe("POST /api/invitations/[invitationId]/resend i revoke", () => {
    it("wysyła ponownie zaproszenie i obsługuje odmowę Core", async () => {
      const ok = await resendInvitationPost(post(`/api/invitations/${UUID_1}/resend`), {
        params: Promise.resolve({ invitationId: UUID_1 }),
      });
      expect(fakeCore.resendInvitation).toHaveBeenCalledWith({ path: { invitationId: UUID_1 } });
      expectRedirect(ok, "/employees", { ok: "resent" });

      fakeCore.resendInvitation.mockRejectedValueOnce(coreError("CONFLICT", "Konto zostało już aktywowane"));
      const err = await resendInvitationPost(post(`/api/invitations/${UUID_1}/resend`), {
        params: Promise.resolve({ invitationId: UUID_1 }),
      });
      expectRedirect(err, "/employees", { error: "CONFLICT" }, "Konto zostało już aktywowane");
    });

    it("cofa zaproszenie i obsługuje odmowę Core", async () => {
      const ok = await revokeInvitationPost(post(`/api/invitations/${UUID_1}/revoke`), {
        params: Promise.resolve({ invitationId: UUID_1 }),
      });
      expect(fakeCore.revokeInvitation).toHaveBeenCalledWith({ path: { invitationId: UUID_1 } });
      expectRedirect(ok, "/employees", { ok: "revoked" });

      fakeCore.revokeInvitation.mockRejectedValueOnce(coreError("NOT_FOUND", "Zaproszenie nie istnieje", 404));
      const err = await revokeInvitationPost(post(`/api/invitations/${UUID_1}/revoke`), {
        params: Promise.resolve({ invitationId: UUID_1 }),
      });
      expectRedirect(err, "/employees", { error: "NOT_FOUND" }, "Zaproszenie nie istnieje");
    });
  });

  describe("POST /api/employees/[employeeId]", () => {
    it("aktualizuje imię, nazwisko i stanowisko pracownika z kontem (bez wysyłania workEmail)", async () => {
      const res = await updateEmployeePost(
        post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan", lastName: "Kowalski", jobTitle: "Programista" })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.updateEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        body: { firstName: "Jan", lastName: "Kowalski", jobTitle: "Programista" },
      });
      expectRedirect(res, "/employees", { ok: "employee-updated" });
    });

    it("aktualizuje lub czyści stanowisko i workEmail pracownika bez konta", async () => {
      const withEmail = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({ firstName: "Ewa", lastName: "Zielińska", jobTitle: "  ", workEmail: "ewa@acme.test" }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.updateEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        body: { firstName: "Ewa", lastName: "Zielińska", jobTitle: null, workEmail: "ewa@acme.test" },
      });
      expectRedirect(withEmail, "/employees", { ok: "employee-updated" });

      const clearedEmail = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({ firstName: "Ewa", lastName: "Zielińska", jobTitle: "", workEmail: "" }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.updateEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        body: { firstName: "Ewa", lastName: "Zielińska", jobTitle: null, workEmail: null },
      });
      expectRedirect(clearedEmail, "/employees", { ok: "employee-updated" });
    });

    it("mapuje błędy Core 409 i 422 na przekierowanie z komunikatem z Core", async () => {
      const conflictMsg = "Nie można zmienić służbowego adresu e-mail pracownika powiązanego z kontem logowania";
      fakeCore.updateEmployee.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await updateEmployeePost(
        post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan", lastName: "Kowalski", workEmail: "a@acme.test" })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(conflict, "/employees", { error: "CONFLICT" }, conflictMsg);

      const domainMsg = "Domena adresu e-mail nie należy do zweryfikowanych domen firmy";
      fakeCore.updateEmployee.mockRejectedValueOnce(coreError("EMAIL_DOMAIN_NOT_ALLOWED", domainMsg, 422));
      const badDomain = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({ firstName: "Jan", lastName: "Kowalski", workEmail: "jan@gmail.com" }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(badDomain, "/employees", { error: "EMAIL_DOMAIN_NOT_ALLOWED" }, domainMsg);

      const validationMsg = "Nieprawidłowy adres e-mail";
      fakeCore.updateEmployee.mockRejectedValueOnce(coreError("VALIDATION_FAILED", validationMsg, 422));
      const badBody = await updateEmployeePost(
        post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan", lastName: "Kowalski", workEmail: "zly-email" })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(badBody, "/employees", { error: "VALIDATION_FAILED" }, validationMsg);
    });

    it("bez sesji przekierowuje na logowanie, a przy brakujących polach lub złym ID zwraca VALIDATION_FAILED", async () => {
      authState.unauthenticated = true;
      const unauth = await updateEmployeePost(
        post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan", lastName: "Kowalski" })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/employees" });

      authState.unauthenticated = false;
      const missingName = await updateEmployeePost(post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan" })), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(missingName, "/employees", { error: "VALIDATION_FAILED" });

      const badId = await updateEmployeePost(
        post("/api/employees/not-a-uuid", formOf({ firstName: "Jan", lastName: "Kowalski" })),
        { params: Promise.resolve({ employeeId: "not-a-uuid" }) },
      );
      expectRedirect(badId, "/employees", { error: "VALIDATION_FAILED" });
      expect(fakeCore.updateEmployee).not.toHaveBeenCalled();
    });

    it("zapisuje wymiar pracy pracownika (własny, wszystkie dni wolne i grafik firmy)", async () => {
      const custom = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({
            firstName: "Jan",
            lastName: "Kowalski",
            workScheduleMode: "custom",
            "workSchedule.day.1": "4",
            "workSchedule.day.3": "4",
            "workSchedule.day.5": "4",
          }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.updateEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        body: {
          firstName: "Jan",
          lastName: "Kowalski",
          jobTitle: null,
          workSchedule: { 1: 240, 3: 240, 5: 240 },
        },
      });
      expectRedirect(custom, "/employees", { ok: "employee-updated" });

      const allOff = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({ firstName: "Jan", lastName: "Kowalski", workScheduleMode: "custom" }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.updateEmployee).toHaveBeenLastCalledWith({
        path: { employeeId: UUID_1 },
        body: { firstName: "Jan", lastName: "Kowalski", jobTitle: null, workSchedule: {} },
      });
      expectRedirect(allOff, "/employees", { ok: "employee-updated" });

      const companyDefault = await updateEmployeePost(
        post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan", lastName: "Kowalski", workScheduleMode: "null" })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.updateEmployee).toHaveBeenLastCalledWith({
        path: { employeeId: UUID_1 },
        body: { firstName: "Jan", lastName: "Kowalski", jobTitle: null, workSchedule: null },
      });
      expectRedirect(companyDefault, "/employees", { ok: "employee-updated" });
    });

    it("odrzuca błędne godziny wymiaru pracy i przekazuje błędy 422 oraz 403 z Core", async () => {
      const badInput = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({
            firstName: "Jan",
            lastName: "Kowalski",
            workScheduleMode: "custom",
            "workSchedule.day.2": "abc",
          }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(
        badInput,
        "/employees",
        { error: "VALIDATION_FAILED" },
        "Wtorek: Wpisz liczbę godzin od 0 do 24, na przykład 8 albo 7,5.",
      );
      expect(fakeCore.updateEmployee).not.toHaveBeenCalled();

      fakeCore.updateEmployee.mockRejectedValueOnce(
        new CoreApiError({
          status: 422,
          code: "VALIDATION_FAILED",
          message: "Błąd walidacji",
          details: [{ field: "workSchedule.1", message: "Wartość musi być od 0 do 1440." }],
          requestId: "req-ws",
        }),
      );
      const core422 = await updateEmployeePost(
        post(
          `/api/employees/${UUID_1}`,
          formOf({
            firstName: "Jan",
            lastName: "Kowalski",
            workScheduleMode: "custom",
            "workSchedule.day.1": "8",
          }),
        ),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(
        core422,
        "/employees",
        { error: "VALIDATION_FAILED" },
        "Poniedziałek: Wartość musi być od 0 do 1440.",
      );

      const deniedMsg = "Brak uprawnień do zarządzania pracownikami";
      fakeCore.updateEmployee.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await updateEmployeePost(
        post(`/api/employees/${UUID_1}`, formOf({ firstName: "Jan", lastName: "Kowalski", workScheduleMode: "null" })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expectRedirect(denied, "/employees", { error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });

  describe("POST /api/employees/[employeeId]/mfa-reset", () => {
    it("resetuje MFA z przekazaniem Idempotency-Key i wraca z komunikatem sukcesu", async () => {
      const res = await resetEmployeeMfaPost(
        post(`/api/employees/${UUID_1}/mfa-reset`, formOf({ idempotencyKey: UUID_2 })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.resetEmployeeMfa).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(res, "/employees", { ok: "mfa-reset" });
    });

    it("odrzuca zły identyfikator i przekazuje odmowę Core (np. konto właściciela)", async () => {
      const invalid = await resetEmployeeMfaPost(post("/api/employees/abc/mfa-reset"), {
        params: Promise.resolve({ employeeId: "abc" }),
      });
      expectRedirect(invalid, "/employees", { error: "VALIDATION_FAILED" });
      expect(fakeCore.resetEmployeeMfa).not.toHaveBeenCalled();

      const conflictMsg = "Nie można zresetować MFA właściciela firmy";
      fakeCore.resetEmployeeMfa.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await resetEmployeeMfaPost(post(`/api/employees/${UUID_1}/mfa-reset`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(conflict, "/employees", { error: "CONFLICT" }, conflictMsg);
    });
  });

  describe("POST /api/employees/[employeeId]/anonymize", () => {
    const remove = (employeeId: string, fields: Record<string, string>) =>
      anonymizeEmployeePost(post(`/api/employees/${employeeId}/anonymize`, formOf(fields)), {
        params: Promise.resolve({ employeeId }),
      });

    it("przekazuje wpisane imię i nazwisko z Idempotency-Key", async () => {
      const res = await remove(UUID_1, { confirmName: " Jan Kowalski ", idempotencyKey: UUID_2 });
      expect(fakeCore.anonymizeEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        body: { confirmName: "Jan Kowalski" },
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(res, "/employees", { ok: "person-data-removed" });
    });

    it("bez wpisanego nazwiska albo ze złym identyfikatorem nie pyta Core, a odmowę Core pokazuje", async () => {
      expectRedirect(await remove(UUID_1, {}), "/employees", { error: "VALIDATION_FAILED" });
      expectRedirect(await remove("abc", { confirmName: "Jan" }), "/employees", { error: "VALIDATION_FAILED" });
      expect(fakeCore.anonymizeEmployee).not.toHaveBeenCalled();

      const reason = "Najpierw wyłącz konto tej osoby";
      fakeCore.anonymizeEmployee.mockRejectedValueOnce(coreError("CONFLICT", reason, 409));
      expectRedirect(
        await remove(UUID_1, { confirmName: "Jan Kowalski" }),
        "/employees",
        { error: "CONFLICT" },
        reason,
      );
    });
  });

  describe("rozliczenia (ADR-0127)", () => {
    const profile = {
      legalName: "Acme Sp. z o.o.",
      taxId: "123-456-32-18",
      addressLine1: "ul. Prosta 1",
      addressLine2: " ",
      postalCode: "00-001",
      city: "Warszawa",
      countryCode: "PL",
      invoiceEmail: "ksiegowosc@acme.test",
    };

    it("zapisuje dane do faktury i wraca na „Rozliczenia”", async () => {
      const response = await updateBillingProfilePost(post("/api/billing/profile", formOf(profile)));
      expect(fakeCore.updateBillingProfile).toHaveBeenCalledWith({ body: { ...profile, addressLine2: null } });
      expect(response.headers.get("Location")).toBe("http://portal.localhost:3400/billing?ok=billing-profile-saved");
    });

    it("pokazuje powód odmowy z Core bez nazwy technicznej pola", async () => {
      fakeCore.updateBillingProfile.mockRejectedValueOnce(
        new CoreApiError({
          status: 422,
          code: "VALIDATION_FAILED",
          message: "Błędne dane wejściowe",
          details: [{ field: "taxId", message: "Podaj poprawny NIP" }],
          requestId: "req-1",
        }),
      );
      const response = await updateBillingProfilePost(
        new Request("http://portal.localhost:3400/api/billing/profile", {
          method: "POST",
          headers: { Accept: "application/json" },
          body: formOf(profile),
        }),
      );
      expect(response.status).toBe(422);
      await expect(response.json()).resolves.toMatchObject({ ok: false, message: "Podaj poprawny NIP" });
    });

    it("przekierowuje do pliku z Core i nie przyjmuje innej nazwy pliku", async () => {
      const url = "https://pliki.monorise.test/invoices/1?podpis=abc";
      fakeCore.createInvoiceDownload.mockResolvedValueOnce({ url, expiresAt: "2026-12-25T12:05:00.000Z" });
      const download = (invoiceId: string, file: string) =>
        downloadInvoicePost(post(`/api/billing/invoices/${invoiceId}/files/${file}/download`), {
          params: Promise.resolve({ invoiceId, file }),
        });

      const response = await download(UUID_1, "upo");
      expect(fakeCore.createInvoiceDownload).toHaveBeenCalledWith({ path: { invoiceId: UUID_1, file: "upo" } });
      expect(response.headers.get("Location")).toBe(url);
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");

      for (const [invoiceId, file] of [
        [UUID_1, "zip"],
        ["abc", "pdf"],
      ] as const) {
        const rejected = await download(invoiceId, file);
        expect(rejected.headers.get("Location")).toBe("http://portal.localhost:3400/billing?error=VALIDATION_FAILED");
      }
      expect(fakeCore.createInvoiceDownload).toHaveBeenCalledTimes(1);
    });
  });

  describe("POST /api/organization/data-exports", () => {
    const page = "/settings/data-export";
    const download = (exportId: string, fileId: string) =>
      downloadDataExportPost(post(`/api/organization/data-exports/${exportId}/files/${fileId}/download`), {
        params: Promise.resolve({ exportId, fileId }),
      });

    it("zleca eksport z Idempotency-Key i pokazuje, od kiedy można zlecić następny", async () => {
      const send = () =>
        createDataExportPost(post("/api/organization/data-exports", formOf({ idempotencyKey: UUID_2 })));
      expectRedirect(await send(), page, { ok: "data-export-created" });
      expect(fakeCore.createDataExport).toHaveBeenCalledWith({ headers: { "Idempotency-Key": UUID_2 } });

      const reason = "Kolejny eksport danych firmy możesz zlecić od 24 grudnia 2026 10:00.";
      fakeCore.createDataExport.mockRejectedValueOnce(coreError("CONFLICT", reason, 409));
      expectRedirect(await send(), page, { error: "CONFLICT" }, reason);
    });

    it("przekierowuje prosto na adres pliku, bez zmian w adresie i bez zapisu w pamięci przeglądarki", async () => {
      const url = "https://files.example.test/exports/a.zip?X-Amz-Signature=abc%2B1&X-Amz-Expires=300";
      fakeCore.createDataExportDownload.mockResolvedValueOnce({ url, expiresAt: "2026-12-23T10:05:00.000Z" });
      const response = await download(UUID_1, UUID_2);
      expect(fakeCore.createDataExportDownload).toHaveBeenCalledWith({ path: { exportId: UUID_1, fileId: UUID_2 } });
      expect(response.status).toBe(303);
      expect(response.headers.get("Location")).toBe(url);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    });

    it("wraca na stronę, gdy plik wygasł albo adres jest zły", async () => {
      expectRedirect(await download("abc", UUID_2), page, { error: "VALIDATION_FAILED" });
      expect(fakeCore.createDataExportDownload).not.toHaveBeenCalled();
      const reason = "Nie znaleziono pliku eksportu";
      fakeCore.createDataExportDownload.mockRejectedValueOnce(coreError("NOT_FOUND", reason, 404));
      expectRedirect(await download(UUID_1, UUID_2), page, { error: "NOT_FOUND" }, reason);
    });
  });

  describe("POST /api/organization/support-access", () => {
    const page = "/settings/support-access";
    const grant = (entries: Array<[string, string]>) =>
      grantSupportAccessPost(post("/api/organization/support-access", formOf(entries)));
    const revoke = (grantId: string) =>
      revokeSupportAccessPost(post(`/api/organization/support-access/${grantId}/revoke`), {
        params: Promise.resolve({ grantId }),
      });

    it("udziela dostępu do wybranych aplikacji z Idempotency-Key, a pustego powodu nie wysyła", async () => {
      const fields: Array<[string, string]> = [
        ["products", "timotime"],
        ["products", "kivotasks"],
        ["durationHours", "48"],
        ["idempotencyKey", UUID_2],
      ];
      expectRedirect(await grant([...fields, ["reason", " Zgłoszenie 123 "]]), page, { ok: "support-access-granted" });
      const products = ["timotime", "kivotasks"];
      expect(fakeCore.createSupportAccessGrant).toHaveBeenLastCalledWith({
        body: { products, durationHours: 48, reason: "Zgłoszenie 123" },
        headers: { "Idempotency-Key": UUID_2 },
      });
      await grant([...fields, ["reason", "  "]]);
      expect(fakeCore.createSupportAccessGrant).toHaveBeenLastCalledWith({
        body: { products, durationHours: 48 },
        headers: { "Idempotency-Key": UUID_2 },
      });
    });

    it("bez aplikacji albo z czasem spoza listy wraca z powodem, bez pytania Core", async () => {
      const error = { error: "VALIDATION_FAILED" };
      expectRedirect(await grant([["durationHours", "48"]]), page, error, "Wybierz co najmniej jedną aplikację.");
      for (const hours of ["", "0", "5", "720"]) {
        const response = await grant([
          ["products", "timotime"],
          ["durationHours", hours],
        ]);
        expectRedirect(response, page, error, "Wybierz czas z listy.");
      }
      expect(fakeCore.createSupportAccessGrant).not.toHaveBeenCalled();
    });

    it("odwołuje dostęp, a przy zakończonym pokazuje powód z Core", async () => {
      expectRedirect(await revoke(UUID_1), page, { ok: "support-access-revoked" });
      expect(fakeCore.revokeSupportAccessGrant).toHaveBeenCalledWith({ path: { grantId: UUID_1 } });
      const reason = "Ta zgoda już nie działa";
      fakeCore.revokeSupportAccessGrant.mockRejectedValueOnce(coreError("CONFLICT", reason, 409));
      expectRedirect(await revoke(UUID_1), page, { error: "CONFLICT" }, reason);
      expectRedirect(await revoke("abc"), page, { error: "VALIDATION_FAILED" });
    });
  });

  describe("POST /api/employees/[employeeId]/deactivate i reactivate", () => {
    it("wyłącza konto z przekazaniem Idempotency-Key i wraca z komunikatem sukcesu", async () => {
      const res = await deactivateEmployeePost(
        post(`/api/employees/${UUID_1}/deactivate`, formOf({ idempotencyKey: UUID_2 })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.deactivateEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(res, "/employees", { ok: "account-deactivated" });
    });

    it("włącza konto ponownie z przekazaniem Idempotency-Key i wraca z komunikatem sukcesu", async () => {
      const res = await reactivateEmployeePost(
        post(`/api/employees/${UUID_1}/reactivate`, formOf({ idempotencyKey: UUID_3 })),
        { params: Promise.resolve({ employeeId: UUID_1 }) },
      );
      expect(fakeCore.reactivateEmployee).toHaveBeenCalledWith({
        path: { employeeId: UUID_1 },
        headers: { "Idempotency-Key": UUID_3 },
      });
      expectRedirect(res, "/employees", { ok: "account-reactivated" });
    });

    it("mapuje błędy Core 409, 403 i 404 na komunikat błędu dla wyłączenia i włączenia", async () => {
      const conflictMsg = "Nie można wyłączyć konta właściciela firmy";
      fakeCore.deactivateEmployee.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const deactivateConflict = await deactivateEmployeePost(post(`/api/employees/${UUID_1}/deactivate`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(deactivateConflict, "/employees", { error: "CONFLICT" }, conflictMsg);

      const deniedMsg = "Brak uprawnień do zarządzania pracownikami";
      fakeCore.deactivateEmployee.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const deactivateDenied = await deactivateEmployeePost(post(`/api/employees/${UUID_1}/deactivate`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(deactivateDenied, "/employees", { error: "PERMISSION_DENIED" }, deniedMsg);

      const reactivateConflictMsg = "Konto nie zostało jeszcze aktywowane";
      fakeCore.reactivateEmployee.mockRejectedValueOnce(coreError("CONFLICT", reactivateConflictMsg, 409));
      const reactivateConflict = await reactivateEmployeePost(post(`/api/employees/${UUID_1}/reactivate`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(reactivateConflict, "/employees", { error: "CONFLICT" }, reactivateConflictMsg);

      const notFoundMsg = "Nie znaleziono pracownika";
      fakeCore.reactivateEmployee.mockRejectedValueOnce(coreError("NOT_FOUND", notFoundMsg, 404));
      const reactivateNotFound = await reactivateEmployeePost(post(`/api/employees/${UUID_1}/reactivate`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(reactivateNotFound, "/employees", { error: "NOT_FOUND" }, notFoundMsg);
    });

    it("bez sesji przekierowuje na logowanie i odrzuca nieprawidłowe employeeId bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauthDeactivate = await deactivateEmployeePost(post(`/api/employees/${UUID_1}/deactivate`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(unauthDeactivate, "/api/auth/sign-in", { returnTo: "/employees" });

      const unauthReactivate = await reactivateEmployeePost(post(`/api/employees/${UUID_1}/reactivate`), {
        params: Promise.resolve({ employeeId: UUID_1 }),
      });
      expectRedirect(unauthReactivate, "/api/auth/sign-in", { returnTo: "/employees" });

      authState.unauthenticated = false;
      const badDeactivateId = await deactivateEmployeePost(post("/api/employees/not-a-uuid/deactivate"), {
        params: Promise.resolve({ employeeId: "not-a-uuid" }),
      });
      expectRedirect(badDeactivateId, "/employees", { error: "VALIDATION_FAILED" });

      const badReactivateId = await reactivateEmployeePost(post("/api/employees/not-a-uuid/reactivate"), {
        params: Promise.resolve({ employeeId: "not-a-uuid" }),
      });
      expectRedirect(badReactivateId, "/employees", { error: "VALIDATION_FAILED" });
      expect(fakeCore.deactivateEmployee).not.toHaveBeenCalled();
      expect(fakeCore.reactivateEmployee).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/units", () => {
    it("tworzy jednostkę nadrzędną z parentId null, gdy pole puste", async () => {
      const res = await createUnitPost(
        post("/api/units", formOf({ name: "Kraków", type: "BRANCH", parentId: "  ", idempotencyKey: UUID_2 })),
      );
      expect(fakeCore.createUnit).toHaveBeenCalledWith({
        body: { name: "Kraków", type: "BRANCH", parentId: null },
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(res, "/structure", { ok: "unit-created" });
    });

    it("tworzy jednostkę podrzędną z podanym parentId", async () => {
      const res = await createUnitPost(
        post("/api/units", formOf({ name: "Sprzedaż", type: "TEAM", parentId: UUID_1 })),
      );
      expect(fakeCore.createUnit).toHaveBeenCalledWith({
        body: { name: "Sprzedaż", type: "TEAM", parentId: UUID_1 },
        headers: { "Idempotency-Key": expect.any(String) },
      });
      expectRedirect(res, "/structure", { ok: "unit-created" });
    });

    it("zwraca VALIDATION_FAILED przy braku nazwy albo złym rodzaju", async () => {
      const noName = await createUnitPost(post("/api/units", formOf({ type: "TEAM" })));
      expectRedirect(noName, "/structure", { error: "VALIDATION_FAILED" });

      const badType = await createUnitPost(post("/api/units", formOf({ name: "Zespół", type: "INVALID" })));
      expectRedirect(badType, "/structure", { error: "VALIDATION_FAILED" });
      expect(fakeCore.createUnit).not.toHaveBeenCalled();
    });

    it("przekazuje odmowę Core z powodem", async () => {
      fakeCore.createUnit.mockRejectedValueOnce(coreError("CONFLICT", "Taka jednostka już istnieje"));
      const res = await createUnitPost(post("/api/units", formOf({ name: "Kraków", type: "BRANCH" })));
      expectRedirect(res, "/structure", { error: "CONFLICT" }, "Taka jednostka już istnieje");
    });
  });

  describe("POST /api/units/[unitId] i archive", () => {
    it("zmienia nazwę jednostki, sprawdza wymagane pole i obsługuje odmowę Core", async () => {
      const ok = await updateUnitPost(post(`/api/units/${UUID_1}`, formOf({ name: "Kraków Południe" })), {
        params: Promise.resolve({ unitId: UUID_1 }),
      });
      expect(fakeCore.updateUnit).toHaveBeenCalledWith({
        path: { unitId: UUID_1 },
        body: { name: "Kraków Południe" },
      });
      expectRedirect(ok, `/structure/${UUID_1}`, { ok: "unit-updated" });

      const invalid = await updateUnitPost(post(`/api/units/${UUID_1}`, formOf({ name: "" })), {
        params: Promise.resolve({ unitId: UUID_1 }),
      });
      expectRedirect(invalid, `/structure/${UUID_1}`, { error: "VALIDATION_FAILED" });
      expect(fakeCore.updateUnit).toHaveBeenCalledTimes(1);

      fakeCore.updateUnit.mockRejectedValueOnce(coreError("CONFLICT", "Nazwa jest już zajęta"));
      const err = await updateUnitPost(post(`/api/units/${UUID_1}`, formOf({ name: "Warszawa" })), {
        params: Promise.resolve({ unitId: UUID_1 }),
      });
      expectRedirect(err, `/structure/${UUID_1}`, { error: "CONFLICT" }, "Nazwa jest już zajęta");
    });

    it("archiwizuje jednostkę i wraca na /structure, a przy błędzie na stronę jednostki", async () => {
      const ok = await archiveUnitPost(post(`/api/units/${UUID_1}/archive`), {
        params: Promise.resolve({ unitId: UUID_1 }),
      });
      expect(fakeCore.updateUnit).toHaveBeenCalledWith({ path: { unitId: UUID_1 }, body: { status: "ARCHIVED" } });
      expectRedirect(ok, "/structure", { ok: "unit-archived" });

      fakeCore.updateUnit.mockRejectedValueOnce(coreError("CONFLICT", "Jednostka ma aktywne zespoły"));
      const err = await archiveUnitPost(post(`/api/units/${UUID_1}/archive`), {
        params: Promise.resolve({ unitId: UUID_1 }),
      });
      expectRedirect(err, `/structure/${UUID_1}`, { error: "CONFLICT" }, "Jednostka ma aktywne zespoły");
    });
  });

  describe("POST /api/units/[unitId]/members i remove", () => {
    it("zapisuje członka albo kierownika jednostki", async () => {
      const res = await putUnitMemberPost(
        post(`/api/units/${UUID_1}/members`, formOf({ employeeId: UUID_2, role: "LEADER" })),
        { params: Promise.resolve({ unitId: UUID_1 }) },
      );
      expect(fakeCore.putUnitMember).toHaveBeenCalledWith({
        path: { unitId: UUID_1, employeeId: UUID_2 },
        body: { role: "LEADER" },
      });
      expectRedirect(res, `/structure/${UUID_1}`, { ok: "member-saved" });
    });

    it("odrzuca nieprawidłową rolę lub brak pracownika bez pytania Core", async () => {
      const badRole = await putUnitMemberPost(
        post(`/api/units/${UUID_1}/members`, formOf({ employeeId: UUID_2, role: "OWNER" })),
        { params: Promise.resolve({ unitId: UUID_1 }) },
      );
      expectRedirect(badRole, `/structure/${UUID_1}`, { error: "VALIDATION_FAILED" });

      const noEmployee = await putUnitMemberPost(post(`/api/units/${UUID_1}/members`, formOf({ role: "MEMBER" })), {
        params: Promise.resolve({ unitId: UUID_1 }),
      });
      expectRedirect(noEmployee, `/structure/${UUID_1}`, { error: "VALIDATION_FAILED" });
      expect(fakeCore.putUnitMember).not.toHaveBeenCalled();
    });

    it("przekazuje odmowę Core przy dodawaniu członka", async () => {
      fakeCore.putUnitMember.mockRejectedValueOnce(coreError("NOT_FOUND", "Nie znaleziono pracownika", 404));
      const res = await putUnitMemberPost(
        post(`/api/units/${UUID_1}/members`, formOf({ employeeId: UUID_2, role: "MEMBER" })),
        { params: Promise.resolve({ unitId: UUID_1 }) },
      );
      expectRedirect(res, `/structure/${UUID_1}`, { error: "NOT_FOUND" }, "Nie znaleziono pracownika");
    });

    it("usuwa członka z jednostki i obsługuje odmowę Core", async () => {
      const ok = await removeUnitMemberPost(post(`/api/units/${UUID_1}/members/${UUID_2}/remove`), {
        params: Promise.resolve({ unitId: UUID_1, employeeId: UUID_2 }),
      });
      expect(fakeCore.deleteUnitMember).toHaveBeenCalledWith({ path: { unitId: UUID_1, employeeId: UUID_2 } });
      expectRedirect(ok, `/structure/${UUID_1}`, { ok: "member-removed" });

      fakeCore.deleteUnitMember.mockRejectedValueOnce(coreError("PERMISSION_DENIED", "Brak uprawnień", 403));
      const err = await removeUnitMemberPost(post(`/api/units/${UUID_1}/members/${UUID_2}/remove`), {
        params: Promise.resolve({ unitId: UUID_1, employeeId: UUID_2 }),
      });
      expectRedirect(err, `/structure/${UUID_1}`, { error: "PERMISSION_DENIED" }, "Brak uprawnień");
    });
  });

  describe("POST /api/roles, [roleId] i archive", () => {
    it("tworzy rolę i kieruje na stronę nowej roli", async () => {
      fakeCore.createRole.mockResolvedValueOnce({ id: UUID_2 });
      const res = await createRolePost(
        post("/api/roles", formOf({ copyFromRoleId: UUID_1, name: "Kierownik zmiany", idempotencyKey: UUID_3 })),
      );
      expect(fakeCore.createRole).toHaveBeenCalledWith({
        body: { copyFromRoleId: UUID_1, name: "Kierownik zmiany" },
        headers: { "Idempotency-Key": UUID_3 },
      });
      expectRedirect(res, `/roles/${UUID_2}`, { ok: "role-created" });
    });

    it("waliduje wymagane pola przy tworzeniu roli i obsługuje odmowę Core", async () => {
      const invalid = await createRolePost(post("/api/roles", formOf({ copyFromRoleId: UUID_1 })));
      expectRedirect(invalid, "/roles", { error: "VALIDATION_FAILED" });
      expect(fakeCore.createRole).not.toHaveBeenCalled();

      fakeCore.createRole.mockRejectedValueOnce(coreError("CONFLICT", "Rola o tej nazwie już istnieje"));
      const err = await createRolePost(post("/api/roles", formOf({ copyFromRoleId: UUID_1, name: "Kadry" })));
      expectRedirect(err, "/roles", { error: "CONFLICT" }, "Rola o tej nazwie już istnieje");
    });

    it("aktualizuje rolę z posortowanymi, unikalnymi uprawnieniami i pustym opisem jako null", async () => {
      const form = formOf([
        ["name", "Kadry"],
        ["description", "   "],
        ["permissions", "core.employees.read"],
        ["permissions", ""],
        ["permissions", "core.employees.manage"],
        ["permissions", "core.employees.read"],
      ]);
      const ok = await updateRolePost(post(`/api/roles/${UUID_1}`, form), {
        params: Promise.resolve({ roleId: UUID_1 }),
      });
      expect(fakeCore.updateRole).toHaveBeenCalledWith({
        path: { roleId: UUID_1 },
        body: {
          name: "Kadry",
          description: null,
          permissions: ["core.employees.manage", "core.employees.read"],
        },
      });
      expectRedirect(ok, `/roles/${UUID_1}`, { ok: "role-updated" });

      const invalid = await updateRolePost(post(`/api/roles/${UUID_1}`, formOf({ description: "Opis" })), {
        params: Promise.resolve({ roleId: UUID_1 }),
      });
      expectRedirect(invalid, `/roles/${UUID_1}`, { error: "VALIDATION_FAILED" });
      expect(fakeCore.updateRole).toHaveBeenCalledTimes(1);

      fakeCore.updateRole.mockRejectedValueOnce(coreError("PERMISSION_DENIED", "Gotowej roli nie można zmienić", 403));
      const err = await updateRolePost(post(`/api/roles/${UUID_1}`, formOf({ name: "Kadry" })), {
        params: Promise.resolve({ roleId: UUID_1 }),
      });
      expectRedirect(err, `/roles/${UUID_1}`, { error: "PERMISSION_DENIED" }, "Gotowej roli nie można zmienić");
    });

    it("archiwizuje rolę i wraca na /roles, a przy błędzie na stronę roli", async () => {
      const ok = await archiveRolePost(post(`/api/roles/${UUID_1}/archive`), {
        params: Promise.resolve({ roleId: UUID_1 }),
      });
      expect(fakeCore.archiveRole).toHaveBeenCalledWith({ path: { roleId: UUID_1 } });
      expectRedirect(ok, "/roles", { ok: "role-archived" });

      fakeCore.archiveRole.mockRejectedValueOnce(coreError("CONFLICT", "Rola ma aktywne przypisania"));
      const err = await archiveRolePost(post(`/api/roles/${UUID_1}/archive`), {
        params: Promise.resolve({ roleId: UUID_1 }),
      });
      expectRedirect(err, `/roles/${UUID_1}`, { error: "CONFLICT" }, "Rola ma aktywne przypisania");
    });
  });

  describe("POST /api/role-assignments i remove", () => {
    it("przypisuje rolę w zakresie całej firmy (org) albo jednostki (unit:<uuid>)", async () => {
      const orgRes = await createRoleAssignmentPost(
        post(
          "/api/role-assignments",
          formOf({ accountId: UUID_1, roleId: UUID_2, scope: "org", idempotencyKey: UUID_3 }),
        ),
      );
      expect(fakeCore.createRoleAssignment).toHaveBeenCalledWith({
        body: { accountId: UUID_1, roleId: UUID_2, scopeType: "ORGANIZATION", scopeId: null },
        headers: { "Idempotency-Key": UUID_3 },
      });
      expectRedirect(orgRes, `/roles/${UUID_2}`, { ok: "role-assigned" });

      const unitRes = await createRoleAssignmentPost(
        post("/api/role-assignments", formOf({ accountId: UUID_1, roleId: UUID_2, scope: `unit:${UUID_3}` })),
      );
      expect(fakeCore.createRoleAssignment).toHaveBeenCalledWith({
        body: { accountId: UUID_1, roleId: UUID_2, scopeType: "UNIT", scopeId: UUID_3 },
        headers: { "Idempotency-Key": expect.any(String) },
      });
      expectRedirect(unitRes, `/roles/${UUID_2}`, { ok: "role-assigned" });
    });

    it("odrzuca błędny zakres albo brakujące pola bez pytania Core", async () => {
      const badScope = await createRoleAssignmentPost(
        post("/api/role-assignments", formOf({ accountId: UUID_1, roleId: UUID_2, scope: "unit:../x" })),
      );
      expectRedirect(badScope, `/roles/${UUID_2}`, { error: "VALIDATION_FAILED" });

      const noAccount = await createRoleAssignmentPost(
        post("/api/role-assignments", formOf({ roleId: UUID_2, scope: "org" })),
      );
      expectRedirect(noAccount, `/roles/${UUID_2}`, { error: "VALIDATION_FAILED" });

      const badRoleRedirect = await createRoleAssignmentPost(
        post("/api/role-assignments", formOf({ accountId: UUID_1, roleId: "../x", scope: "org" })),
      );
      expect(fakeCore.createRoleAssignment).toHaveBeenCalledWith({
        body: { accountId: UUID_1, roleId: "../x", scopeType: "ORGANIZATION", scopeId: null },
        headers: { "Idempotency-Key": expect.any(String) },
      });
      expectRedirect(badRoleRedirect, "/roles", { ok: "role-assigned" });
    });

    it("przekazuje odmowę Core przy przypisaniu roli", async () => {
      fakeCore.createRoleAssignment.mockRejectedValueOnce(coreError("CONFLICT", "Rola jest już przypisana"));
      const res = await createRoleAssignmentPost(
        post("/api/role-assignments", formOf({ accountId: UUID_1, roleId: UUID_2, scope: "org" })),
      );
      expectRedirect(res, `/roles/${UUID_2}`, { error: "CONFLICT" }, "Rola jest już przypisana");
    });

    it("odbiera przypisanie roli z powrotem na stronę roli lub listę ról", async () => {
      const ok = await removeRoleAssignmentPost(
        post(`/api/role-assignments/${UUID_1}/remove`, formOf({ roleId: UUID_2 })),
        { params: Promise.resolve({ assignmentId: UUID_1 }) },
      );
      expect(fakeCore.deleteRoleAssignment).toHaveBeenCalledWith({ path: { assignmentId: UUID_1 } });
      expectRedirect(ok, `/roles/${UUID_2}`, { ok: "role-unassigned" });

      fakeCore.deleteRoleAssignment.mockRejectedValueOnce(coreError("NOT_FOUND", "Przypisanie nie istnieje", 404));
      const err = await removeRoleAssignmentPost(post(`/api/role-assignments/${UUID_1}/remove`), {
        params: Promise.resolve({ assignmentId: UUID_1 }),
      });
      expectRedirect(err, "/roles", { error: "NOT_FOUND" }, "Przypisanie nie istnieje");
    });
  });

  describe("POST /api/app-access i revoke", () => {
    it("nadaje dostęp do aplikacji, waliduje pola i obsługuje odmowę Core", async () => {
      const ok = await grantAppAccessPost(
        post("/api/app-access", formOf({ accountId: UUID_1, product: "timotime", idempotencyKey: UUID_2 })),
      );
      expect(fakeCore.grantAppAccess).toHaveBeenCalledWith({
        body: { accountId: UUID_1, product: "timotime" },
        headers: { "Idempotency-Key": UUID_2 },
      });
      expectRedirect(ok, "/apps", { ok: "access-granted" });

      const invalid = await grantAppAccessPost(post("/api/app-access", formOf({ product: "timotime" })));
      expectRedirect(invalid, "/apps", { error: "VALIDATION_FAILED" });
      expect(fakeCore.grantAppAccess).toHaveBeenCalledTimes(1);

      const message = "Dostęp do aplikacji można włączyć wyłącznie aktywnemu kontu";
      fakeCore.grantAppAccess.mockRejectedValueOnce(coreError("CONFLICT", message));
      const err = await grantAppAccessPost(post("/api/app-access", formOf({ accountId: UUID_1, product: "timotime" })));
      expectRedirect(err, "/apps", { error: "CONFLICT" }, message);
    });

    it("odbiera dostęp do aplikacji i obsługuje odmowę Core", async () => {
      const ok = await revokeAppAccessPost(post(`/api/app-access/${UUID_1}/revoke`), {
        params: Promise.resolve({ appAccessId: UUID_1 }),
      });
      expect(fakeCore.revokeAppAccess).toHaveBeenCalledWith({ path: { appAccessId: UUID_1 } });
      expectRedirect(ok, "/apps", { ok: "access-revoked" });

      fakeCore.revokeAppAccess.mockRejectedValueOnce(coreError("NOT_FOUND", "Nie znaleziono dostępu", 404));
      const err = await revokeAppAccessPost(post(`/api/app-access/${UUID_1}/revoke`), {
        params: Promise.resolve({ appAccessId: UUID_1 }),
      });
      expectRedirect(err, "/apps", { error: "NOT_FOUND" }, "Nie znaleziono dostępu");
    });

    it("wraca na /employees przy back=/employees i ignoruje obce adresy", async () => {
      const granted = await grantAppAccessPost(
        post("/api/app-access", formOf({ accountId: UUID_1, product: "timotime", back: "/employees" })),
      );
      expectRedirect(granted, "/employees", { ok: "access-granted" });

      const revoked = await revokeAppAccessPost(
        post(`/api/app-access/${UUID_1}/revoke`, formOf({ back: "/employees" })),
        { params: Promise.resolve({ appAccessId: UUID_1 }) },
      );
      expectRedirect(revoked, "/employees", { ok: "access-revoked" });

      const untrusted = await grantAppAccessPost(
        post("/api/app-access", formOf({ accountId: UUID_1, product: "timotime", back: "https://zly.example" })),
      );
      expectRedirect(untrusted, "/apps", { ok: "access-granted" });
    });
  });

  describe("POST i PUT /api/notifications/[category]", () => {
    const putJson = (path: string, body: unknown) =>
      new Request(`http://portal.localhost:3400${path}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

    it("POST przełącza opcjonalną kategorię formularzem HTML i wraca z komunikatem sukcesu", async () => {
      const off = await updateNotificationPreferencePost(
        post("/api/notifications/timotime.reminders", formOf({ enabled: "false" })),
        { params: Promise.resolve({ category: "timotime.reminders" }) },
      );
      expect(fakeCore.updateMyNotificationPreference).toHaveBeenCalledWith({
        path: { category: "timotime.reminders" },
        body: { enabled: false },
      });
      expectRedirect(off, "/settings/notifications", { ok: "notification-disabled" });

      const on = await updateNotificationPreferencePost(
        post("/api/notifications/kivotasks.assignments", formOf({ enabled: "true" })),
        { params: Promise.resolve({ category: "kivotasks.assignments" }) },
      );
      expect(fakeCore.updateMyNotificationPreference).toHaveBeenLastCalledWith({
        path: { category: "kivotasks.assignments" },
        body: { enabled: true },
      });
      expectRedirect(on, "/settings/notifications", { ok: "notification-enabled" });

      const phoneOff = await updateNotificationPreferencePost(
        post("/api/notifications/kivotasks.assignments", formOf({ pushEnabled: "false" })),
        { params: Promise.resolve({ category: "kivotasks.assignments" }) },
      );
      expect(fakeCore.updateMyNotificationPreference).toHaveBeenLastCalledWith({
        path: { category: "kivotasks.assignments" },
        body: { pushEnabled: false },
      });
      expectRedirect(phoneOff, "/settings/notifications", { ok: "notification-disabled" });
    });

    it("POST odrzuca błędną kategorię lub wartość enabled oraz przekazuje 422 z Core", async () => {
      const badCategory = await updateNotificationPreferencePost(
        post("/api/notifications/..%2Fx", formOf({ enabled: "false" })),
        { params: Promise.resolve({ category: "../x" }) },
      );
      expectRedirect(badCategory, "/settings/notifications", { error: "VALIDATION_FAILED" });

      const badEnabled = await updateNotificationPreferencePost(
        post("/api/notifications/timotime.reminders", formOf({ enabled: "maybe" })),
        { params: Promise.resolve({ category: "timotime.reminders" }) },
      );
      expectRedirect(badEnabled, "/settings/notifications", { error: "VALIDATION_FAILED" });
      expect(fakeCore.updateMyNotificationPreference).not.toHaveBeenCalled();

      const lockedMsg = "Nie można wyłączyć obowiązkowej kategorii powiadomień.";
      fakeCore.updateMyNotificationPreference.mockRejectedValueOnce(coreError("VALIDATION_FAILED", lockedMsg, 422));
      const locked = await updateNotificationPreferencePost(
        post("/api/notifications/security", formOf({ enabled: "false" })),
        { params: Promise.resolve({ category: "security" }) },
      );
      expectRedirect(locked, "/settings/notifications", { error: "VALIDATION_FAILED" }, lockedMsg);
    });

    it("PUT aktualizuje opcjonalną kategorię i zwraca kopertę JSON 200", async () => {
      const updated = {
        category: "kivotasks.assignments",
        channel: "notifications",
        description: "Powiadomienia o przypisanych zadaniach.",
        enabled: false,
        name: "Przypisania do zadań",
        optional: true,
        product: "kivotasks",
      };
      fakeCore.updateMyNotificationPreference.mockResolvedValueOnce(updated);

      const res = await updateNotificationPreferencePut(
        putJson("/api/notifications/kivotasks.assignments", { enabled: false }),
        { params: Promise.resolve({ category: "kivotasks.assignments" }) },
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(fakeCore.updateMyNotificationPreference).toHaveBeenCalledWith({
        path: { category: "kivotasks.assignments" },
        body: { enabled: false },
      });
      await expect(res.json()).resolves.toEqual({
        data: updated,
        meta: { requestId: expect.any(String) },
        error: null,
      });

      fakeCore.updateMyNotificationPreference.mockResolvedValueOnce({ ...updated, pushEnabled: true });
      await updateNotificationPreferencePut(
        putJson("/api/notifications/kivotasks.assignments", { pushEnabled: true }),
        {
          params: Promise.resolve({ category: "kivotasks.assignments" }),
        },
      );
      expect(fakeCore.updateMyNotificationPreference).toHaveBeenLastCalledWith({
        path: { category: "kivotasks.assignments" },
        body: { pushEnabled: true },
      });
    });

    it("PUT zwraca 422 dla kategorii obowiązkowej z Core, błędnej ścieżki lub błędnego ciała", async () => {
      const lockedMsg = "Tej kategorii powiadomień nie można wyłączyć.";
      fakeCore.updateMyNotificationPreference.mockRejectedValueOnce(coreError("VALIDATION_FAILED", lockedMsg, 422));
      const locked = await updateNotificationPreferencePut(putJson("/api/notifications/security", { enabled: false }), {
        params: Promise.resolve({ category: "security" }),
      });
      expect(locked.status).toBe(422);
      await expect(locked.json()).resolves.toEqual({
        data: null,
        meta: { requestId: expect.any(String) },
        error: { code: "VALIDATION_FAILED", message: lockedMsg, details: [] },
      });

      const badCategory = await updateNotificationPreferencePut(
        putJson("/api/notifications/..%2Fx", { enabled: false }),
        { params: Promise.resolve({ category: "../x" }) },
      );
      expect(badCategory.status).toBe(422);

      const badBody = await updateNotificationPreferencePut(
        putJson("/api/notifications/timotime.reminders", { enabled: "false" }),
        { params: Promise.resolve({ category: "timotime.reminders" }) },
      );
      expect(badBody.status).toBe(422);
      expect(fakeCore.updateMyNotificationPreference).toHaveBeenCalledTimes(1);
    });

    it("PUT obsługuje brak sesji (401), token bearer (401) oraz niedostępność Core (503)", async () => {
      authState.unauthenticated = true;
      const unauth = await updateNotificationPreferencePut(
        putJson("/api/notifications/timotime.reminders", { enabled: false }),
        { params: Promise.resolve({ category: "timotime.reminders" }) },
      );
      expect(unauth.status).toBe(401);

      authState.unauthenticated = false;
      authState.viaBearer = true;
      const bearer = await updateNotificationPreferencePut(
        putJson("/api/notifications/timotime.reminders", { enabled: false }),
        { params: Promise.resolve({ category: "timotime.reminders" }) },
      );
      expect(bearer.status).toBe(401);

      authState.viaBearer = false;
      fakeCore.updateMyNotificationPreference.mockRejectedValueOnce(new CoreApiUnavailableError("Connection refused"));
      const offline = await updateNotificationPreferencePut(
        putJson("/api/notifications/timotime.reminders", { enabled: false }),
        { params: Promise.resolve({ category: "timotime.reminders" }) },
      );
      expect(offline.status).toBe(503);
      await expect(offline.json()).resolves.toEqual({
        data: null,
        meta: { requestId: expect.any(String) },
        error: {
          code: "UNAVAILABLE",
          message: "Core jest chwilowo niedostępny. Spróbuj za chwilę.",
          details: [],
        },
      });
    });
  });

  describe("POST /api/organization/days-off", () => {
    it("dodaje dzień wolny firmy z Idempotency-Key i wraca na wybrany rok", async () => {
      const res = await createDayOffPost(
        post(
          "/api/organization/days-off?year=2026",
          formOf({ date: "2026-08-14", name: "Dzień wolny za 15 sierpnia", idempotencyKey: UUID_1 }),
        ),
      );
      expect(fakeCore.createOrganizationDayOff).toHaveBeenCalledWith({
        body: { date: "2026-08-14", name: "Dzień wolny za 15 sierpnia" },
        headers: { "Idempotency-Key": UUID_1 },
      });
      expectRedirect(res, "/settings/days-off", { year: "2026", ok: "day-off-created" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca błędne pola bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await createDayOffPost(
        post("/api/organization/days-off?year=2026", formOf({ date: "2026-08-14", name: "Wolny piątek" })),
      );
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/settings/days-off?year=2026" });

      authState.unauthenticated = false;
      const badDate = await createDayOffPost(
        post("/api/organization/days-off?year=2026", formOf({ date: "2026-02-30", name: "Wolny piątek" })),
      );
      expectRedirect(
        badDate,
        "/settings/days-off",
        { year: "2026", error: "VALIDATION_FAILED" },
        "Podaj prawidłową datę w formacie RRRR-MM-DD.",
      );

      const emptyName = await createDayOffPost(
        post("/api/organization/days-off", formOf({ date: "2026-08-14", name: "   " })),
      );
      expectRedirect(emptyName, "/settings/days-off", { error: "VALIDATION_FAILED" });
      expect(fakeCore.createOrganizationDayOff).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 409, 422 i 403 na przekierowanie z komunikatem z Core", async () => {
      const conflictMsg = "Dzień wolny firmy dla tej daty już istnieje";
      fakeCore.createOrganizationDayOff.mockRejectedValueOnce(coreError("CONFLICT", conflictMsg, 409));
      const conflict = await createDayOffPost(
        post("/api/organization/days-off?year=2026", formOf({ date: "2026-08-14", name: "Wolny piątek" })),
      );
      expectRedirect(conflict, "/settings/days-off", { year: "2026", error: "CONFLICT" }, conflictMsg);

      const deniedMsg = "Brak uprawnień do zarządzania firmą";
      fakeCore.createOrganizationDayOff.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await createDayOffPost(
        post("/api/organization/days-off?year=2026", formOf({ date: "2026-08-14", name: "Wolny piątek" })),
      );
      expectRedirect(denied, "/settings/days-off", { year: "2026", error: "PERMISSION_DENIED" }, deniedMsg);

      const validationMsg = "Nazwa musi mieć co najmniej 2 znaki";
      fakeCore.createOrganizationDayOff.mockRejectedValueOnce(coreError("VALIDATION_FAILED", validationMsg, 422));
      const invalid = await createDayOffPost(
        post("/api/organization/days-off?year=2026", formOf({ date: "2026-08-14", name: "A" })),
      );
      expectRedirect(invalid, "/settings/days-off", { year: "2026", error: "VALIDATION_FAILED" }, validationMsg);
    });
  });

  describe("POST /api/organization/days-off/[dayOffId]/delete", () => {
    it("usuwa dzień wolny firmy i wraca z zachowaniem roku", async () => {
      const res = await deleteDayOffPost(post(`/api/organization/days-off/${UUID_1}/delete?year=2026`), {
        params: Promise.resolve({ dayOffId: UUID_1 }),
      });
      expect(fakeCore.deleteOrganizationDayOff).toHaveBeenCalledWith({ path: { dayOffId: UUID_1 } });
      expectRedirect(res, "/settings/days-off", { year: "2026", ok: "day-off-deleted" });
    });

    it("bez sesji przekierowuje na logowanie i odrzuca złe dayOffId bez pytania Core", async () => {
      authState.unauthenticated = true;
      const unauth = await deleteDayOffPost(post(`/api/organization/days-off/${UUID_1}/delete?year=2027`), {
        params: Promise.resolve({ dayOffId: UUID_1 }),
      });
      expectRedirect(unauth, "/api/auth/sign-in", { returnTo: "/settings/days-off?year=2027" });

      authState.unauthenticated = false;
      const badId = await deleteDayOffPost(post("/api/organization/days-off/not-a-uuid/delete?year=2026"), {
        params: Promise.resolve({ dayOffId: "not-a-uuid" }),
      });
      expectRedirect(badId, "/settings/days-off", { year: "2026", error: "VALIDATION_FAILED" });
      expect(fakeCore.deleteOrganizationDayOff).not.toHaveBeenCalled();
    });

    it("mapuje błędy Core 404 i 403 oraz ignoruje niepoprawny parametr roku", async () => {
      const notFoundMsg = "Nie znaleziono dnia wolnego firmy";
      fakeCore.deleteOrganizationDayOff.mockRejectedValueOnce(coreError("NOT_FOUND", notFoundMsg, 404));
      const notFound = await deleteDayOffPost(post(`/api/organization/days-off/${UUID_1}/delete?year=..%2Fevil`), {
        params: Promise.resolve({ dayOffId: UUID_1 }),
      });
      expectRedirect(notFound, "/settings/days-off", { error: "NOT_FOUND" }, notFoundMsg);

      const deniedMsg = "Brak uprawnień do zarządzania firmą";
      fakeCore.deleteOrganizationDayOff.mockRejectedValueOnce(coreError("PERMISSION_DENIED", deniedMsg, 403));
      const denied = await deleteDayOffPost(post(`/api/organization/days-off/${UUID_1}/delete?year=2026`), {
        params: Promise.resolve({ dayOffId: UUID_1 }),
      });
      expectRedirect(denied, "/settings/days-off", { year: "2026", error: "PERMISSION_DENIED" }, deniedMsg);
    });
  });
});
