import type { ReactNode } from "react";
import { PanelShell } from "@/components/PanelShell";
import { appLinks } from "@/server/app-links";
import { load, loadOrganizationUsage, requirePageSession } from "@/server/page";

export const dynamic = "force-dynamic";

/** Układ panelu: szkielet z biblioteki (tło, pasek boczny, paleta poleceń) z firmą i zalogowaną osobą z Core. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { core } = await requirePageSession();
  const [me, auditAccess, usage] = await Promise.all([
    // Dwa ostatnie odczyty sprawdzają tylko, czy pokazać „Dziennik” i „Miejsce na pliki”
    load(() => core.getMe()),
    load(() => core.listAuditLog({ query: { limit: 1 } })),
    loadOrganizationUsage(),
  ]);
  const isOwner = me.ok && me.data.account.isOwner;
  const canReadAudit = isOwner || auditAccess.ok;

  return (
    <PanelShell
      organizationName={me.ok ? me.data.organization.name : "Twoja firma"}
      personName={me.ok ? `${me.data.employee.firstName} ${me.data.employee.lastName}` : null}
      isOwner={isOwner}
      canReadAudit={canReadAudit}
      settingsAccess={{ storage: isOwner || usage.ok, dataExport: isOwner }}
      apps={me.ok ? me.data.apps : null}
      appLinks={me.ok ? appLinks(me.data.apps, me.data.account.email) : {}}
    >
      {children}
    </PanelShell>
  );
}
