import { idempotencyHeaders } from "@/lib/idempotency";
import { SETTINGS_SUPPORT_ACCESS_PATH } from "@/lib/settings";
import { parseSupportAccessForm } from "@/lib/support-access";
import { InvalidForm, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/** Zgoda na dostęp serwisowy zespołu Monorise (ADR-0119). Core sprawdza, że daje ją Owner. */
export const POST = formAction(SETTINGS_SUPPORT_ACCESS_PATH, async ({ core, form }) => {
  const body = parseSupportAccessForm(form);
  if (typeof body === "string") throw new InvalidForm("supportAccess", body);
  await core.createSupportAccessGrant({ body, headers: idempotencyHeaders(form) });
  return { ok: "support-access-granted" };
});
