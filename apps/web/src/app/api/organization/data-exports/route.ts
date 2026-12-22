import { idempotencyHeaders } from "@/lib/idempotency";
import { SETTINGS_DATA_EXPORT_PATH } from "@/lib/settings";
import { formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/** Zlecenie eksportu danych firmy (ADR-0120). Core sprawdza, że pyta Owner i że minęły 24 godziny. */
export const POST = formAction(SETTINGS_DATA_EXPORT_PATH, async ({ core, form }) => {
  await core.createDataExport({ headers: idempotencyHeaders(form) });
  return { ok: "data-export-created" };
});
