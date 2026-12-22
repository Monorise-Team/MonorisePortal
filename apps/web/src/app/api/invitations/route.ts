import { idempotencyHeaders } from "@/lib/idempotency";
import { parseInvitationForm } from "@/lib/invitation-form";
import { InvalidForm, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/**
 * Zaproszenie (Core: `core.employees.manage`, adres w zweryfikowanej domenie firmy): nowa osoba z imieniem
 * i nazwiskiem (oraz opcjonalnie działem, wymiarem pracy, aplikacjami i rolami) albo istniejący pracownik
 * bez konta (`employeeId`).
 */
export const POST = formAction("/employees", async ({ core, form }) => {
  const parsed = parseInvitationForm(form);
  if (!parsed.ok) throw new InvalidForm(parsed.field, parsed.detail);
  await core.createInvitation({
    body: parsed.body,
    headers: idempotencyHeaders(form),
  });
  return { ok: "invited" };
});
