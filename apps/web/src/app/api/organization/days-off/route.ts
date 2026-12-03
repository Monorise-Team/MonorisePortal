import { buildDaysOffHref, isCalendarDate, parseCalendarYear } from "@/lib/calendar";
import { idempotencyHeaders } from "@/lib/idempotency";
import { InvalidForm, formAction, required } from "@/server/form";

export const dynamic = "force-dynamic";

/** Dodanie dnia wolnego firmy (Core: `core.organization.manage` albo właściciel, ADR-0107). */
export const POST = async (request: Request) => {
  const returnPath = buildDaysOffHref(new URL(request.url).searchParams.get("year"));
  return formAction(returnPath, async ({ core, form }) => {
    const date = required(form, "date");
    const name = required(form, "name");
    if (!isCalendarDate(date)) {
      throw new InvalidForm("date", "Podaj prawidłową datę w formacie RRRR-MM-DD.");
    }
    await core.createOrganizationDayOff({
      body: { date, name },
      headers: idempotencyHeaders(form),
    });
    const targetYear = parseCalendarYear(date.slice(0, 4));
    return { ok: "day-off-created", to: buildDaysOffHref(targetYear) };
  })(request);
};
