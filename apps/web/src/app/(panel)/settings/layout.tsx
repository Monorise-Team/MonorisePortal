import type { ReactNode } from "react";
import { SettingsNavigation } from "@/components/SettingsNavigation";

/** Wspólny układ sekcji ustawień: Wygląd, Powiadomienia, Dni wolne i Miejsce na pliki. */
export default function SettingsSectionLayout({ children }: { children: ReactNode }) {
  return <SettingsNavigation>{children}</SettingsNavigation>;
}
