"use client";

import { SettingsLayout, type SettingsNavItem } from "@monorise-team/ui";
import { Bell, CalendarDays, Palette } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { SETTINGS_SECTIONS, resolveSettingsSection, settingsHrefFor, type SettingsSectionId } from "@/lib/settings";

export const SETTINGS_SECTION_ICONS: Record<SettingsSectionId, ReactNode> = {
  appearance: <Palette size={16} />,
  notifications: <Bell size={16} />,
  "days-off": <CalendarDays size={16} />,
};

const SETTINGS_NAV_ITEMS: SettingsNavItem[] = SETTINGS_SECTIONS.map((section) => ({
  id: section.id,
  label: section.label,
  description: section.description,
  href: section.href,
  icon: SETTINGS_SECTION_ICONS[section.id],
}));

/** Nawigacja po sekcjach ustawień oparta na adresie URL; linki działają również bez JavaScriptu. */
export function SettingsNavigation({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activeId = resolveSettingsSection(pathname);

  return (
    <SettingsLayout
      surface="none"
      items={SETTINGS_NAV_ITEMS}
      activeId={activeId}
      onActiveChange={(id) => router.push(settingsHrefFor(id))}
    >
      {children}
    </SettingsLayout>
  );
}
