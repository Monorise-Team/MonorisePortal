import type { ReactNode } from "react";
import { PanelShell } from "@/components/PanelShell";
import { contractEndNotice } from "@/lib/contract-end";
import { appLinks } from "@/server/app-links";
import { config } from "@/server/config";
import { load, loadBillingProfile, loadOrganization, loadOrganizationUsage, requirePageSession } from "@/server/page";

export const dynamic = "force-dynamic";

/** Układ panelu: szkielet z biblioteki (tło, pasek boczny, paleta poleceń) z firmą i zalogowaną osobą z Core. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { core } = await requirePageSession();
  const [me, organization, auditAccess, usage, billing] = await Promise.all([
    load(() => core.getMe()),
    loadOrganization(),
    // Trzy ostatnie odczyty sprawdzają tylko, czy pokazać „Dziennik”, „Miejsce na pliki” i „Rozliczenia”
    load(() => core.listAuditLog({ query: { limit: 1 } })),
    loadOrganizationUsage(),
    loadBillingProfile(),
  ]);
  const isOwner = me.ok && me.data.account.isOwner;
  const canReadAudit = isOwner || auditAccess.ok;

  return (
    <PanelShell
      organizationName={me.ok ? me.data.organization.name : "Twoja firma"}
      personName={me.ok ? `${me.data.employee.firstName} ${me.data.employee.lastName}` : null}
      isOwner={isOwner}
      canReadAudit={canReadAudit}
      canReadBilling={isOwner || billing.ok}
      settingsAccess={{
        storage: isOwner || usage.ok,
        dataExport: isOwner,
        supportAccess: isOwner,
      }}
      apps={me.ok ? me.data.apps : null}
      appLinks={me.ok ? appLinks(me.data.apps, me.data.account.email) : {}}
      phoneSignInUrl={new URL("/account#phone", config.coreAuthUrl).toString()}
      contractEnd={organization.ok ? contractEndNotice(organization.data, isOwner) : null}
    >
      {children}
    </PanelShell>
  );
}
