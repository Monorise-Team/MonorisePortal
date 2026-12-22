import type { ReactNode } from "react";
import { SettingsNavigation } from "@/components/SettingsNavigation";

/** Wspólny układ sekcji ustawień: Wygląd, Powiadomienia i sekcje całej firmy. */
export default function SettingsSectionLayout({ children }: { children: ReactNode }) {
  return <SettingsNavigation>{children}</SettingsNavigation>;
}
