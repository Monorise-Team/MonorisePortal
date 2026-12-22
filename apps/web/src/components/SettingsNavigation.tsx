"use client";

import { SettingsLayout, type SettingsNavItem } from "@monorise-team/ui";
import { Bell, CalendarDays, HardDrive, Palette } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  resolveSettingsSection,
  settingsHrefFor,
  visibleSettingsSections,
  type SettingsSectionId,
} from "@/lib/settings";

export const SETTINGS_SECTION_ICONS: Record<SettingsSectionId, ReactNode> = {
  appearance: <Palette size={16} />,
  notifications: <Bell size={16} />,
  "days-off": <CalendarDays size={16} />,
  storage: <HardDrive size={16} />,
};

/** Czy zalogowana osoba widzi „Miejsce na pliki”; wartość z układu panelu przekazuje `PanelShell`. */
export const StorageAccessContext = createContext(false);

/** Nawigacja po sekcjach ustawień oparta na adresie URL; linki działają również bez JavaScriptu. */
export function SettingsNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeId = resolveSettingsSection(pathname);
  const canSeeStorage = useContext(StorageAccessContext);
  const items = useMemo<SettingsNavItem[]>(
    () =>
      // Osoba, która weszła z linku bez uprawnienia, widzi sekcję z wyjaśnieniem, a nie „Wygląd”
      visibleSettingsSections(canSeeStorage || activeId === "storage").map((section) => ({
        id: section.id,
        label: section.label,
        description: section.description,
        href: section.href,
        icon: SETTINGS_SECTION_ICONS[section.id],
      })),
    [activeId, canSeeStorage],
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
