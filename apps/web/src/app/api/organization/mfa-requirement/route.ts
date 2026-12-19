import { InvalidForm, formAction, required } from "@/server/form";

export const dynamic = "force-dynamic";

/** „Wymagaj MFA od wszystkich” w firmie (ADR-0117; Core: tylko właściciel). */
export const POST = formAction("/", async ({ core, form }) => {
  const value = required(form, "requiredForAll");
  if (value !== "true" && value !== "false") throw new InvalidForm("requiredForAll");
  const requiredForAll = value === "true";
  await core.setOrganizationMfaRequirement({ body: { requiredForAll } });
  return { ok: requiredForAll ? "mfa-required-on" : "mfa-required-off" };
});
