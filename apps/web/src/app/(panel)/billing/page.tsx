import type { BillingProfile } from "@monorise-team/sdk";
import { Banner, Button, Card, CardTitle, EmptyState } from "@monorise-team/ui";
import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { BillingProfileForm } from "@/components/BillingProfileForm";
import { Facts } from "@/components/Facts";
import { InvoiceCard } from "@/components/InvoiceCard";
import { LoadFailed, Notice } from "@/components/Notice";
import { PanelCardHeader } from "@/components/PanelCardHeader";
import { BILLING_MANAGE_PERMISSION, BILLING_PATH, countryName } from "@/lib/billing";
import { hasCompanyPermission } from "@/lib/organization";
import { load, loadBillingProfile, requirePageSession } from "@/server/page";

interface Props {
  searchParams: Promise<{ cursor?: string; ok?: string; error?: string }>;
}

/** Rozliczenia (ADR-0127): faktury za Monorise z danymi do przelewu i plikami oraz dane do faktury. */
export default async function BillingPage({ searchParams }: Props) {
  const [{ cursor, ok, error }, { core }] = await Promise.all([searchParams, requirePageSession()]);
  const [me, profile, invoices] = await Promise.all([
    load(() => core.getMe()),
    loadBillingProfile(),
    load(() => core.listInvoices({ query: { ...(cursor && { cursor }) } })),
  ]);
  const heading = <h1 className="text-xl font-semibold text-text-primary">Rozliczenia</h1>;
  if (!profile.ok) {
    return (
      <>
        {heading}
        {profile.code === "PERMISSION_DENIED" ? (
          <Banner
            tone="neutral"
            message="Faktury za Monorise widzi właściciel firmy i osoby z rolą „Rozliczenia” albo „Administrator firmy” w całej firmie. O rolę poproś osobę, która zarządza rolami."
          />
        ) : (
          <LoadFailed code={profile.code} />
        )}
      </>
    );
  }
  const canManage = me.ok && (me.data.account.isOwner || (await canManageBilling(me.data.account.id)));
  const profileCard = <ProfileCard key="profile" profile={profile.data} canManage={canManage} />;
  return (
    <>
      {heading}
      <Notice ok={ok} error={error} />
      {/* Bez danych do faktury nie wystawimy faktury, więc najpierw prosimy o nie */}
      {!profile.data && profileCard}

      {!invoices.ok && <LoadFailed code={invoices.code} />}
      {invoices.ok && invoices.data.items.length === 0 && (
        <EmptyState
          icon={<ReceiptText />}
          title="Nie ma jeszcze żadnej faktury"
          description="Gdy zespół Monorise wystawi fakturę, pojawi się tutaj, a Ty dostaniesz e-mail."
        />
      )}
      {invoices.ok && invoices.data.items.length > 0 && (
        <ul className="flex flex-col gap-4">
          {invoices.data.items.map((invoice) => (
            <InvoiceCard key={invoice.id} invoice={invoice} />
          ))}
        </ul>
      )}
      {invoices.ok && (cursor || invoices.data.nextCursor) && (
        <nav aria-label="Strony listy faktur" className="flex flex-wrap gap-2">
          {cursor && (
            <Button asChild variant="ghost" size="sm">
              <Link href={BILLING_PATH}>Najnowsze faktury</Link>
            </Button>
          )}
          {invoices.data.nextCursor && (
            <Button asChild variant="secondary" size="sm">
              <Link href={`${BILLING_PATH}?${new URLSearchParams({ cursor: invoices.data.nextCursor })}`}>
                Starsze faktury
              </Link>
            </Button>
          )}
        </nav>
      )}

      {profile.data && profileCard}
    </>
  );
}

/** Czy pokazać formularz danych do faktury; o zapisie i tak decyduje Core. */
async function canManageBilling(accountId: string): Promise<boolean> {
  const { core } = await requirePageSession();
  const [assignments, roles] = await Promise.all([
    load(() => core.listRoleAssignments({ query: { accountId, limit: 100 } })),
    load(() => core.listRoles({ query: { includeTemplates: true, limit: 100 } })),
  ]);
  return (
    assignments.ok &&
    roles.ok &&
    hasCompanyPermission(BILLING_MANAGE_PERMISSION, assignments.data.items, roles.data.items)
  );
}

function ProfileCard({ profile, canManage }: { profile: BillingProfile | null; canManage: boolean }) {
  return (
    <Card className="p-4">
      <PanelCardHeader>
        <CardTitle>Dane do faktury</CardTitle>
      </PanelCardHeader>
      <div className="flex flex-col gap-4">
        {!profile && (
          <p className="max-w-prose text-sm text-text-secondary">
            {canManage
              ? "Uzupełnij dane firmy, żebyśmy mogli wystawić fakturę za Monorise."
              : "Firma nie podała jeszcze danych do faktury. Uzupełni je właściciel firmy albo osoba z rolą „Rozliczenia”."}
          </p>
        )}
        {profile && !canManage && <ProfileFacts profile={profile} />}
        {canManage && (
          <>
            {profile && (
              <p className="max-w-prose text-sm text-text-secondary">
                Zmiana działa od następnej faktury. Błąd na wystawionej fakturze poprawi korekta, o którą poproś zespół
                Monorise.
              </p>
            )}
            {/* Po zapisaniu formularz startuje od nowych danych */}
            <BillingProfileForm key={profile?.updatedAt ?? "new"} profile={profile} />
          </>
        )}
      </div>
    </Card>
  );
}

function ProfileFacts({ profile }: { profile: BillingProfile }) {
  const address = [
    profile.addressLine1,
    profile.addressLine2,
    `${profile.postalCode} ${profile.city}`,
    countryName(profile.countryCode),
  ];
  return (
    <Facts
      items={[
        ["Nazwa", profile.legalName],
        ["NIP albo VAT UE", profile.taxId],
        ["Adres", address.filter(Boolean).join(", ")],
        ["E-mail do faktur", profile.invoiceEmail],
      ]}
    />
  );
}
