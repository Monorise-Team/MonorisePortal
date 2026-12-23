"use client";

import { SettingsLayout, type SettingsNavItem } from "@monorise-team/ui";
import { Bell, CalendarDays, Download, HardDrive, LifeBuoy, Palette } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  NO_SETTINGS_ACCESS,
  resolveSettingsSection,
  settingsHrefFor,
  visibleSettingsSections,
  type SettingsAccess,
  type SettingsSectionId,
} from "@/lib/settings";

export const SETTINGS_SECTION_ICONS: Record<SettingsSectionId, ReactNode> = {
  appearance: <Palette size={16} />,
  notifications: <Bell size={16} />,
  "days-off": <CalendarDays size={16} />,
  storage: <HardDrive size={16} />,
  "data-export": <Download size={16} />,
  "support-access": <LifeBuoy size={16} />,
};

/** Sekcje całej firmy dostępne dla zalogowanej osoby; wartość z układu panelu przekazuje `PanelShell`. */
export const SettingsAccessContext = createContext<SettingsAccess>(NO_SETTINGS_ACCESS);

/** Nawigacja po sekcjach ustawień oparta na adresie URL; linki działają również bez JavaScriptu. */
export function SettingsNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeId = resolveSettingsSection(pathname);
  const access = useContext(SettingsAccessContext);
  const items = useMemo<SettingsNavItem[]>(
    () =>
      // Osoba, która weszła z linku bez uprawnienia, widzi sekcję z wyjaśnieniem, a nie „Wygląd”
      visibleSettingsSections({
        storage: access.storage || activeId === "storage",
        dataExport: access.dataExport || activeId === "data-export",
        supportAccess: access.supportAccess || activeId === "support-access",
      }).map((section) => ({
        id: section.id,
        label: section.label,
        description: section.description,
        href: section.href,
        icon: SETTINGS_SECTION_ICONS[section.id],
      })),
    [activeId, access],
  );

  return (
    <SettingsLayout
      surface="none"
      items={items}
      activeId={activeId}
      onActiveChange={(id) => router.push(settingsHrefFor(id))}
    >
      {children}
    </SettingsLayout>
  );
}
