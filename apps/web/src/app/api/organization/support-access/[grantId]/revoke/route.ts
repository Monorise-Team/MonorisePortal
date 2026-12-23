import { isId } from "@/lib/ids";
import { SETTINGS_SUPPORT_ACCESS_PATH } from "@/lib/settings";
import { InvalidForm, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/** Odwołanie dostępu serwisowego (ADR-0119). */
export const POST = async (request: Request, { params }: { params: Promise<{ grantId: string }> }) => {
  const { grantId } = await params;
  return formAction(SETTINGS_SUPPORT_ACCESS_PATH, async ({ core }) => {
    if (!isId(grantId)) throw new InvalidForm("grantId");
    await core.revokeSupportAccessGrant({ path: { grantId } });
    return { ok: "support-access-revoked" };
  })(request);
};
