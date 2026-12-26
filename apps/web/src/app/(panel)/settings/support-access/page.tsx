import { Badge, Button, Card, CardTitle, ProductIcon, Select, TextField } from "@monorise-team/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { IdempotencyField } from "@/components/IdempotencyField";
import { LoadFailed, Notice } from "@/components/Notice";
import { PanelCardHeader } from "@/components/PanelCardHeader";
import {
  buildAuditHref,
  formatAuditAction,
  formatAuditActor,
  formatAuditDateTime,
  type AuditLogEntry,
} from "@/lib/audit";
import { isProductSlug, productLabel } from "@/lib/products";
import {
  DEFAULT_SUPPORT_ACCESS_HOURS,
  SUPPORT_ACCESS_DURATIONS,
  SUPPORT_ACCESS_REASON_MAX_LENGTH,
  formatSupportAccessTime,
  isEmergencyAccess,
  supportAccessEnding,
  supportAccessFacts,
  supportAccessProducts,
  supportableProducts,
  type SupportAccessGrant,
} from "@/lib/support-access";
import { load, requirePageSession } from "@/server/page";

/** Ostatnie wpisy przy działającej zgodzie; całość jest w dzienniku. */
const HISTORY_LIMIT = 10;

/** Dostęp serwisowy zespołu Monorise (ADR-0119), tylko dla Ownera. Zwykłe formularze, działa bez JavaScriptu. */
export default async function SupportAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [{ ok, error }, { core }] = await Promise.all([searchParams, requirePageSession()]);
  const grants = await load(() => core.listSupportAccessGrants({ query: { limit: 20 } }));
  if (!grants.ok) return <LoadFailed code={grants.code} />;

  const active = grants.data.items.filter(({ status }) => status === "ACTIVE");
  const past = grants.data.items.filter(({ status }) => status !== "ACTIVE");
  const [entitlements, ...histories] = await Promise.all([
    load(() => core.listEntitlements({ query: { limit: 100 } })),
    ...active.map(({ id }) =>
      load(() => core.listAuditLog({ query: { supportAccessGrantId: id, limit: HISTORY_LIMIT } })),
    ),
  ]);

  const products = entitlements.ok ? supportableProducts(entitlements.data.items) : [];

  return (
    <>
      <Notice ok={ok} error={error} />

      {active.map((grant, index) => {
        const history = histories[index];
        return <ActiveGrant key={grant.id} grant={grant} history={history?.ok ? history.data.items : []} />;
      })}

      <Card className="p-4">
        <PanelCardHeader>
          <CardTitle>Nowy dostęp</CardTitle>
        </PanelCardHeader>
        <div className="flex max-w-prose flex-col gap-4 text-sm text-text-secondary">
          <p>
            Zespół Monorise nie widzi danych Twojej firmy. Gdy potrzebujesz pomocy, możesz mu pokazać wybrane aplikacje
            na określony czas.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Zobaczy dane, ale niczego nie zmieni.</li>
            <li>Nie zobaczy danych wrażliwych, na przykład numerów PESEL i wynagrodzeń.</li>
            {products.includes("avenmail") && (
              <li>Nie przeczyta wiadomości e-mail. W AvenMail zobaczy tylko ustawienia skrzynek, bez haseł.</li>
            )}
            <li>Każde wejście zapiszemy w dzienniku firmy.</li>
            <li>Dostęp możesz odwołać w każdej chwili.</li>
          </ul>
          <p className="text-xs text-text-tertiary">
            Bez Twojej zgody zespół Monorise wejdzie tylko przy ataku, awarii z utratą danych albo nakazie sądu,
            najwyżej na 24 godziny. Od razu dostaniesz e-mail z powodem.
          </p>
          {entitlements.ok ? <GrantForm products={products} /> : <LoadFailed code={entitlements.code} />}
        </div>
      </Card>

      {past.length > 0 && (
        <Card className="p-4">
          <PanelCardHeader>
            <CardTitle>Wcześniejsze dostępy</CardTitle>
          </PanelCardHeader>
          <ul className="divide-y divide-border-primary text-sm">
            {past.map((grant) => (
              <li key={grant.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                <div className="min-w-0">
                  <p className="text-text-primary">{supportAccessProducts(grant)}</p>
                  <p className="text-xs text-text-tertiary">
                    Od {formatSupportAccessTime(grant.startsAt)} do{" "}
                    {formatSupportAccessTime(grant.revokedAt ?? grant.expiresAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {isEmergencyAccess(grant) && <Badge tone="danger">Awaryjny</Badge>}
                  <Badge>{supportAccessEnding(grant)}</Badge>
                  <HistoryLink grant={grant}>Historia</HistoryLink>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function GrantForm({ products }: { products: readonly string[] }) {
  if (products.length === 0) return <p>Twoja firma nie ma teraz żadnej włączonej aplikacji.</p>;
  return (
    <form method="post" action="/api/organization/support-access" className="flex flex-col gap-3 sm:max-w-md">
      <IdempotencyField />
      <fieldset className="flex min-w-0 flex-col gap-2 rounded-control border border-border-primary p-3">
        <legend className="px-1 text-xs font-medium text-text-secondary">Aplikacje</legend>
        {products.map((product) => (
          <label key={product} className="flex cursor-pointer items-center gap-2 text-sm text-text-primary">
            <input
              type="checkbox"
              name="products"
              value={product}
              className="size-4 shrink-0 rounded-[4px] border border-border-primary accent-[var(--mr-accent)]"
            />
            {isProductSlug(product) && <ProductIcon product={product} size={20} alt="" />}
            <span>{productLabel(product)}</span>
          </label>
        ))}
      </fieldset>
      <Select name="durationHours" label="Jak długo" defaultValue={String(DEFAULT_SUPPORT_ACCESS_HOURS)}>
        {SUPPORT_ACCESS_DURATIONS.map(({ hours, label }) => (
          <option key={hours} value={hours}>
            {label}
          </option>
        ))}
      </Select>
      <TextField
        name="reason"
        label="Powód (nieobowiązkowy)"
        maxLength={SUPPORT_ACCESS_REASON_MAX_LENGTH}
        placeholder="np. Zgłoszenie 123"
        autoComplete="off"
      />
      <Button type="submit" variant="primary" className="self-start">
        Udziel dostępu
      </Button>
    </form>
  );
}

function ActiveGrant({ grant, history }: { grant: SupportAccessGrant; history: readonly AuditLogEntry[] }) {
  const emergency = isEmergencyAccess(grant);
  return (
    <Card className="p-4">
      <PanelCardHeader>
        <CardTitle className="overflow-visible whitespace-normal">
          Zespół Monorise widzi: {supportAccessProducts(grant)}
        </CardTitle>
        {emergency && (
          <Badge tone="danger" className="shrink-0">
            Awaryjny
          </Badge>
        )}
      </PanelCardHeader>
      <div className="flex flex-col gap-4 text-sm">
        {emergency && (
          <p className="max-w-prose text-text-secondary">
            Ten dostęp działa bez zgody firmy, bo zdarzyło się coś pilnego. Sprawdziły go dwie osoby z zespołu Monorise.
            Nie da się go odwołać: skończy się sam albo wcześniej, gdy zespół zakończy pracę.
          </p>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {supportAccessFacts(grant).map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-text-tertiary">{label}</dt>
              <dd className="min-w-0 break-words text-text-primary">{value}</dd>
            </div>
          ))}
        </dl>
        {history.length > 0 && (
          <div>
            <h3 className="text-xs font-medium text-text-secondary">Co się działo</h3>
            <ul className="divide-y divide-border-primary">
              {history.map((entry) => (
                <li key={entry.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <span className="text-text-primary">{formatAuditAction(entry)}</span>
                  <span className="text-xs text-text-tertiary">
                    {formatAuditActor(entry)}, {formatAuditDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {!emergency && (
            <form method="post" action={`/api/organization/support-access/${grant.id}/revoke`}>
              <Button type="submit" variant="danger" size="sm">
                Odwołaj dostęp
                <span className="sr-only">: {supportAccessProducts(grant)}</span>
              </Button>
            </form>
          )}
          <HistoryLink grant={grant}>Pełna historia w dzienniku</HistoryLink>
        </div>
      </div>
    </Card>
  );
}

function HistoryLink({ grant, children }: { grant: SupportAccessGrant; children: ReactNode }) {
  return (
    <Button asChild variant="ghost" size="sm">
      <Link href={buildAuditHref({ supportAccessGrantId: grant.id })}>
        {children}
        <span className="sr-only">: {supportAccessProducts(grant)}</span>
      </Link>
    </Button>
  );
}
