import { Badge, Banner, Button, Card, CardHeader, CardTitle, EmptyState, TextField } from "@monorise-team/ui";
import Link from "next/link";
import { IdempotencyField } from "@/components/IdempotencyField";
import { LoadFailed, Notice } from "@/components/Notice";
import {
  CALENDAR_DAY_KIND,
  buildCreateDayOffAction,
  buildDaysOffHref,
  buildDeleteDayOffAction,
  formatCalendarDateLong,
  formatCalendarWeekday,
  formatWeekendHolidayHint,
  getCurrentCalendarYear,
  getSelectableCalendarYears,
  resolveCalendarYear,
} from "@/lib/calendar";
import { hasOrganizationManagePermission } from "@/lib/organization";
import { load, requirePageSession } from "@/server/page";

interface Props {
  searchParams: Promise<{ year?: string; ok?: string; error?: string }>;
}

/**
 * Dni wolne firmy (ADR-0107): wspólny kalendarz świąt ustawowych i dni wolnych wyznaczonych przez firmę,
 * podpowiedź o świętach przypadających w sobotę (art. 130 § 2 KP) oraz dodawanie i usuwanie dni wolnych firmy.
 */
export default async function DaysOffPage({ searchParams }: Props) {
  const { year, ok, error } = await searchParams;
  const currentYear = getCurrentCalendarYear();
  const selectableYears = getSelectableCalendarYears(currentYear);
  const selectedYear = resolveCalendarYear(year, currentYear);

  const { core } = await requirePageSession();
  const [me, calendar] = await Promise.all([
    load(() => core.getMe()),
    load(() => core.getOrganizationCalendar({ query: { year: selectedYear } })),
  ]);

  const isOwner = me.ok && me.data.account.isOwner;
  const [assignments, roles] = await Promise.all([
    !isOwner && me.ok
      ? load(() => core.listRoleAssignments({ query: { accountId: me.data.account.id, limit: 100 } }))
      : Promise.resolve(null),
    !isOwner && me.ok
      ? load(() => core.listRoles({ query: { includeTemplates: true, limit: 100 } }))
      : Promise.resolve(null),
  ]);

  const canManageOrganization =
    isOwner ||
    (assignments?.ok && roles?.ok ? hasOrganizationManagePermission(assignments.data.items, roles.data.items) : false);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-text-primary">Dni wolne</h1>
        <nav aria-label="Wybór roku" className="flex items-center gap-2">
          {selectableYears.map((optionYear) => (
            <Button key={optionYear} asChild size="sm" variant={optionYear === selectedYear ? "primary" : "outline"}>
              <Link href={buildDaysOffHref(optionYear)} aria-current={optionYear === selectedYear ? "page" : undefined}>
                {optionYear}
              </Link>
            </Button>
          ))}
        </nav>
      </div>

      <p className="text-sm text-text-secondary">
        Wspólny kalendarz świąt ustawowych i dni wolnych wyznaczonych przez firmę. Dzień wolny firmy obowiązuje
        wszystkich pracowników w aplikacjach Monorise.
      </p>

      <Notice ok={ok} error={error} />

      {calendar.ok && calendar.data.weekendHolidays.length > 0 && (
        <Banner
          tone="warning"
          title={
            calendar.data.weekendHolidays.length === 1
              ? "Święto w sobotę (art. 130 § 2 Kodeksu pracy)"
              : "Święta w sobotę (art. 130 § 2 Kodeksu pracy)"
          }
        >
          <ul className="mt-1 flex flex-col gap-1">
            {calendar.data.weekendHolidays.map((holiday) => (
              <li key={holiday.date}>{formatWeekendHolidayHint(holiday)}</li>
            ))}
          </ul>
        </Banner>
      )}

      <Card className="p-4">
        <CardHeader>
          <CardTitle>Kalendarz {selectedYear}</CardTitle>
        </CardHeader>
        {!calendar.ok ? (
          <LoadFailed code={calendar.code} />
        ) : calendar.data.days.length === 0 ? (
          <EmptyState title="Brak dni wolnych" description="W tym roku nie zapisano żadnych dni wolnych." />
        ) : (
          <ul className="divide-y divide-border-primary">
            {calendar.data.days.map((day) => {
              const kind = CALENDAR_DAY_KIND[day.kind] ?? {
                label: day.kind.toLowerCase(),
                tone: "neutral" as const,
              };
              const weekday = formatCalendarWeekday(day.date);
              const showDelete = canManageOrganization && day.kind === "COMPANY_DAY_OFF" && typeof day.id === "string";

              return (
                <li key={day.id ?? `${day.kind}-${day.date}`} className="flex flex-col gap-2 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-text-primary">{day.name}</p>
                      <p className="text-xs text-text-tertiary">
                        {formatCalendarDateLong(day.date)}
                        {weekday ? ` · ${weekday}` : ""}
                      </p>
                    </div>
                    <Badge tone={kind.tone}>{kind.label}</Badge>
                  </div>

                  {showDelete && day.id && (
                    <details className="w-full pt-1">
                      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-danger hover:underline">
                        Usuń
                        <span className="sr-only"> dzień wolny {day.name}</span>
                      </summary>
                      <form
                        method="post"
                        action={buildDeleteDayOffAction(day.id, selectedYear)}
                        className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-control border border-border-primary p-3"
                      >
                        <p className="text-xs text-text-secondary">
                          Czy na pewno usunąć dzień wolny{" "}
                          <span className="font-medium text-text-primary">{day.name}</span> (
                          {formatCalendarDateLong(day.date)})?
                        </p>
                        <Button type="submit" variant="danger" size="sm">
                          Usuń dzień wolny
                        </Button>
                      </form>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {canManageOrganization && (
        <Card id="dodaj-dzien-wolny" className="scroll-mt-4 p-4">
          <CardHeader>
            <CardTitle>Dodaj dzień wolny firmy</CardTitle>
          </CardHeader>
          <p className="mb-3 text-sm text-text-secondary">
            Wyznacz dodatkowy dzień wolny dla całej firmy, na przykład w zamian za święto przypadające w sobotę.
          </p>
          <form
            key={selectedYear}
            method="post"
            action={buildCreateDayOffAction(selectedYear)}
            className="flex flex-col gap-3 sm:max-w-md"
          >
            <IdempotencyField />
            <TextField
              name="date"
              type="date"
              label="Data"
              required
              min={`${selectedYear}-01-01`}
              max={`${selectedYear}-12-31`}
            />
            <TextField
              name="name"
              label="Nazwa"
              required
              minLength={2}
              maxLength={120}
              placeholder="np. Dzień wolny za 15 sierpnia"
              autoComplete="off"
            />
            <Button type="submit" variant="primary" className="self-start">
              Dodaj dzień wolny
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
