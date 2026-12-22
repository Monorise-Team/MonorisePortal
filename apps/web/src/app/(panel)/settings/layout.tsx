import type { ReactNode } from "react";
import { SettingsNavigation } from "@/components/SettingsNavigation";

/** Wspólny układ sekcji ustawień: Wygląd, Powiadomienia i Dni wolne. */
export default function SettingsSectionLayout({ children }: { children: ReactNode }) {
  return <SettingsNavigation>{children}</SettingsNavigation>;
}
