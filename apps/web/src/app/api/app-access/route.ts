import { appAccessReturnPath } from "@/lib/access";
import { idempotencyHeaders } from "@/lib/idempotency";
import { formAction, required } from "@/server/form";

export const dynamic = "force-dynamic";

/** Nadanie osobie dostępu do aplikacji firmy (Core: `core.app_access.manage`). */
export const POST = async (request: Request) => {
  const back = appAccessReturnPath(await request.clone().formData());
  return formAction(back, async ({ core, form }) => {
    await core.grantAppAccess({
      body: { accountId: required(form, "accountId"), product: required(form, "product") },
      headers: idempotencyHeaders(form),
    });
    return { ok: "access-granted" };
  })(request);
};
