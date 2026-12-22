import type { ReactNode } from "react";
import { PanelShell } from "@/components/PanelShell";
import { appLinks } from "@/server/app-links";
import { load, requirePageSession } from "@/server/page";

export const dynamic = "force-dynamic";

/** Układ panelu: szkielet z biblioteki (tło, pasek boczny, paleta poleceń) z firmą i zalogowaną osobą z Core. */
export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { core } = await requirePageSession();
  const [me, auditAccess] = await Promise.all([
    load(() => core.getMe()),
    load(() => core.listAuditLog({ query: { limit: 1 } })),
  ]);
  const isOwner = me.ok && me.data.account.isOwner;
  const canReadAudit = isOwner || auditAccess.ok;

  return (
    <PanelShell
      organizationName={me.ok ? me.data.organization.name : "Twoja firma"}
      personName={me.ok ? `${me.data.employee.firstName} ${me.data.employee.lastName}` : null}
      isOwner={isOwner}
      canReadAudit={canReadAudit}
      apps={me.ok ? me.data.apps : null}
      appLinks={me.ok ? appLinks(me.data.apps, me.data.account.email) : {}}
    >
      {children}
    </PanelShell>
  );
}
