import { buildDaysOffHref } from "@/lib/calendar";
import { isId } from "@/lib/ids";
import { InvalidForm, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/** Usunięcie dnia wolnego firmy (Core: `core.organization.manage` albo właściciel, ADR-0107). */
export const POST = async (request: Request, { params }: { params: Promise<{ dayOffId: string }> }) => {
  const { dayOffId } = await params;
  const returnPath = buildDaysOffHref(new URL(request.url).searchParams.get("year"));
  return formAction(returnPath, async ({ core }) => {
    if (!isId(dayOffId)) throw new InvalidForm("dayOffId");
    await core.deleteOrganizationDayOff({ path: { dayOffId } });
    return { ok: "day-off-deleted" };
  })(request);
};
