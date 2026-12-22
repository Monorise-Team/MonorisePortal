import { idempotencyHeaders } from "@/lib/idempotency";
import { isId } from "@/lib/ids";
import { InvalidForm, formAction, required } from "@/server/form";

export const dynamic = "force-dynamic";

/**
 * „Usuń dane osoby” (ADR-0120; Core: właściciel albo `core.employees.manage` w całej firmie). Tego nie da się cofnąć,
 * dlatego Core porównuje wpisane imię i nazwisko z danymi osoby.
 */
export const POST = async (request: Request, { params }: { params: Promise<{ employeeId: string }> }) => {
  const { employeeId } = await params;
  return formAction("/employees", async ({ core, form }) => {
    if (!isId(employeeId)) throw new InvalidForm("employeeId");
    await core.anonymizeEmployee({
      path: { employeeId },
      body: { confirmName: required(form, "confirmName") },
      headers: idempotencyHeaders(form),
    });
    return { ok: "person-data-removed" };
  })(request);
};
