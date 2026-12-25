"use client";

import {
  AdaptiveMonoriseMark,
  AppShell,
  AppSwitcher,
  Avatar,
  Banner,
  Card,
  CommandPalette,
  ShortcutsHelp,
  SidebarCollapseButton,
  SidebarItem,
  SidebarLink,
  SidebarNav,
  SidebarShell,
  ThemeProvider,
  ToastProvider,
  useCommandPalette,
  useHotkeys,
  useSidebar,
  type AppSwitcherApps,
  type CommandPaletteGroup,
} from "@monorise-team/ui";
import {
  AppWindow,
  ArrowLeftRight,
  Building2,
  CalendarDays,
  LogOut,
  Network,
  ReceiptText,
  ScrollText,
  Settings,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Users,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { BILLING_PATH } from "@/lib/billing";
import type { ContractEndNotice } from "@/lib/contract-end";
import {
  SETTINGS_DATA_EXPORT_PATH,
  SETTINGS_PATH,
  isSettingsPathname,
  visibleSettingsSections,
  type SettingsAccess,
} from "@/lib/settings";
import { switchAccountHref } from "@/lib/switch-account";
import type { AppLinks } from "@/server/app-links";
import { SETTINGS_SECTION_ICONS, SettingsAccessContext } from "./SettingsNavigation";

interface Section {
  id: string;
  href: string;
  label: string;
  icon: ReactNode;
  shortcut: string;
  keywords?: string[];
}

const SECTIONS: readonly Section[] = [
  { id: "/", href: "/", label: "Firma", icon: <Building2 size={16} />, shortcut: "g f" },
  { id: "/employees", href: "/employees", label: "Pracownicy", icon: <Users size={16} />, shortcut: "g p" },
  { id: "/structure", href: "/structure", label: "Struktura", icon: <Network size={16} />, shortcut: "g s" },
  { id: "/roles", href: "/roles", label: "Role", icon: <ShieldCheck size={16} />, shortcut: "g r" },
  { id: "/apps", href: "/apps", label: "Aplikacje", icon: <AppWindow size={16} />, shortcut: "g a" },
];

const BILLING_SECTION: Section = {
  id: BILLING_PATH,
  href: BILLING_PATH,
  label: "Rozliczenia",
  icon: <ReceiptText size={16} />,
  shortcut: "g l",
  keywords: ["faktura", "faktury", "ksef", "nip", "przelew"],
};

const AUDIT_SECTION: Section = {
  id: "/audit",
  href: "/audit",
  label: "Dziennik",
  icon: <ScrollText size={16} />,
  shortcut: "g d",
};

const SETTINGS_ENTRY: Section = {
  id: "settings",
  href: SETTINGS_PATH,
  label: "Ustawienia",
  icon: <Settings size={16} />,
  shortcut: "g o",
  keywords: ["ustawienia", "opcje", "settings"],
};

/** „Ustawienia” i ich sekcje w palecie poleceń, skrótach `g …` i oknie pomocy. */
function goSettingsSections(access: SettingsAccess): readonly Section[] {
  return [
    SETTINGS_ENTRY,
    ...visibleSettingsSections(access).map((section) => ({
      id: `settings-${section.id}`,
      href: section.href,
      label: section.label,
      icon: SETTINGS_SECTION_ICONS[section.id],
      shortcut: section.shortcut,
    })),
  ];
}

interface PanelShellProps {
  organizationName: string;
  personName: string | null;
  isOwner: boolean;
  canReadAudit: boolean;
  /** „Rozliczenia”: Owner i osoby z uprawnieniem do faktur w całej firmie (ADR-0127). */
  canReadBilling: boolean;
  /** Sekcje całej firmy w Ustawieniach dostępne dla tej osoby. */
  settingsAccess: SettingsAccess;
  /** Aplikacje osoby z `GET /core/v1/me`; `null`, gdy Core nie odpowiedział (wtedy bez przełącznika). */
  apps: AppSwitcherApps | null;
  /** Adresy pozostałych aplikacji, policzone na serwerze. */
  appLinks: AppLinks;
  /** Kod QR do zalogowania telefonu na stronie konta w Core (ADR-0126). */
  phoneSignInUrl: string;
  /** Termin usunięcia danych firmy po końcu umowy (ADR-0120); `null`, gdy umowa trwa. */
  contractEnd: ContractEndNotice | null;
  children: ReactNode;
}

/**
 * Szkielet panelu (wygląd z aven-mail, MonoriseShared#54–#57): tło z doliną, zwijany pasek boczny, treść na
 * szklanej karcie, paleta poleceń (⌘K / Ctrl+K) i skróty `g …`. Same strony i formularze zostają po stronie
 * serwera i działają bez JavaScriptu.
 */
export function PanelShell(props: PanelShellProps) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ShellContent {...props} />
      </ToastProvider>
    </ThemeProvider>
  );
}

function ShellContent({
  organizationName,
  personName,
  isOwner,
  canReadAudit,
  canReadBilling,
  settingsAccess,
  apps,
  appLinks,
  phoneSignInUrl,
  contractEnd,
  children,
}: PanelShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const palette = useCommandPalette();
  const [helpOpen, setHelpOpen] = useState(false);
  const signOutForm = useRef<HTMLFormElement>(null);

  const visibleSections = useMemo(
    () => [...SECTIONS, ...(canReadBilling ? [BILLING_SECTION] : []), ...(canReadAudit ? [AUDIT_SECTION] : [])],
    [canReadAudit, canReadBilling],
  );
  const settingsSections = useMemo(() => goSettingsSections(settingsAccess), [settingsAccess]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === SETTINGS_PATH) return isSettingsPathname(pathname);
    return pathname.startsWith(href);
  };
  const go = (href: string) => router.push(href);
  const navigate = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    // Zwykły link działa bez JavaScriptu; z JavaScriptem przejście bez przeładowania strony
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    go(href);
  };

  useHotkeys(
    [...visibleSections, ...settingsSections].map((section) => ({
      shortcut: section.shortcut,
      handler: () => go(section.href),
    })),
  );

  const groups = useMemo<CommandPaletteGroup[]>(
    () => [
      {
        id: "go",
        label: "Przejdź do",
        items: [...visibleSections, ...settingsSections].map((section) => ({
          id: section.id,
          label: section.label,
          icon: section.icon,
          shortcut: section.shortcut,
          keywords: section.keywords,
          onSelect: () => go(section.href),
        })),
      },
      {
        id: "actions",
        label: "Działania",
        items: [
          {
            id: "day-off",
            label: "Dodaj dzień wolny firmy…",
            description: "Wyznacz dzień wolny w kalendarzu firmy",
            icon: <CalendarDays size={16} />,
            keywords: ["kalendarz", "święto", "sobota", "wolne"],
            onSelect: () => go("/settings/days-off#dodaj-dzien-wolny"),
          },
          {
            id: "invite",
            label: "Zaproś osobę…",
            description: "Wyślij zaproszenie do nowego pracownika",
            icon: <UserPlus size={16} />,
            keywords: ["zaproszenie", "pracownik", "konto"],
            onSelect: () => go("/employees#zapros"),
          },
          {
            id: "unit",
            label: "Nowa jednostka…",
            description: "Dodaj oddział, dział albo zespół",
            icon: <Network size={16} />,
            keywords: ["struktura", "oddział", "dział", "zespół"],
            onSelect: () => go("/structure#nowa-jednostka"),
          },
          {
            id: "role",
            label: "Nowa rola…",
            description: "Skopiuj gotową rolę i zmień uprawnienia",
            icon: <ShieldCheck size={16} />,
            keywords: ["uprawnienia", "kierownik"],
            onSelect: () => go("/roles#nowa-rola"),
          },
          {
            id: "access",
            label: "Nadaj dostęp do aplikacji…",
            icon: <AppWindow size={16} />,
            keywords: ["timotime", "avenmail", "dostęp"],
            onSelect: () => go("/apps"),
          },
          {
            id: "shortcuts",
            label: "Skróty klawiszowe",
            shortcut: "shift+?",
            onSelect: () => setHelpOpen(true),
          },
          {
            id: "phone-sign-in",
            label: "Zaloguj telefon",
            description: "Pokaż kod QR dla aplikacji na telefonie",
            icon: <Smartphone size={16} />,
            keywords: ["kod qr", "komórka", "aplikacja"],
            onSelect: () => window.location.assign(phoneSignInUrl),
          },
          {
            id: "switch-account",
            label: "Przełącz konto",
            icon: <ArrowLeftRight size={16} />,
            keywords: ["przelacz", "zmien", "konto", "inne konto", "switch", "account"],
            onSelect: switchAccount,
          },
          {
            id: "sign-out",
            label: "Wyloguj",
            icon: <LogOut size={16} />,
            onSelect: () => signOutForm.current?.requestSubmit(),
          },
        ],
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `go` zależy tylko od routera
    [router, visibleSections, phoneSignInUrl],
  );

  return (
    <AppShell>
      <SidebarShell
        aria-label="Sekcje panelu"
        footer={
          <div className="flex flex-col gap-1">
            <SidebarLink
              href={SETTINGS_ENTRY.href}
              icon={SETTINGS_ENTRY.icon}
              label={SETTINGS_ENTRY.label}
              active={isActive(SETTINGS_ENTRY.href)}
              onClick={navigate(SETTINGS_ENTRY.href)}
            />
            <SidebarLink href={phoneSignInUrl} icon={<Smartphone size={16} />} label="Zaloguj telefon" />
            <SidebarItem
              type="button"
              icon={<ArrowLeftRight size={16} />}
              label="Przełącz konto"
              onClick={switchAccount}
            />
            <form ref={signOutForm} method="post" action="/api/auth/sign-out">
              <SidebarItem type="submit" icon={<LogOut size={16} />} label="Wyloguj" />
            </form>
            <SidebarCollapseButton />
          </div>
        }
      >
        <SidebarHeader
          organizationName={organizationName}
          personName={personName}
          isOwner={isOwner}
          apps={apps}
          appLinks={appLinks}
        />
        <SidebarNav>
          {visibleSections.map((section) => (
            <SidebarLink
              key={section.href}
              href={section.href}
              icon={section.icon}
              label={section.label}
              active={isActive(section.href)}
              onClick={navigate(section.href)}
            />
          ))}
        </SidebarNav>
      </SidebarShell>

      {/* `relative`: ukryte etykiety (`sr-only`, pozycja absolutna) zostają w przewijanym obszarze, a nie wydłużają strony */}
      <Card surface="reading" className="relative min-w-0 flex-1 overflow-y-auto">
        <main className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
          {contractEnd && (
            // Pasek jest na każdej stronie, więc nie przerywa czytnikowi ekranu jak `alert`
            <Banner
              role="note"
              tone="warning"
              title={contractEnd.title}
              message={
                <>
                  {contractEnd.message}
                  {contractEnd.showExport && !pathname.startsWith(SETTINGS_DATA_EXPORT_PATH) && (
                    <>
                      {" "}
                      <a
                        href={SETTINGS_DATA_EXPORT_PATH}
                        onClick={navigate(SETTINGS_DATA_EXPORT_PATH)}
                        className="font-medium whitespace-nowrap text-text-primary underline underline-offset-2"
                      >
                        Przejdź do eksportu
                      </a>
                    </>
                  )}
                </>
              }
            />
          )}
          <SettingsAccessContext.Provider value={settingsAccess}>{children}</SettingsAccessContext.Provider>
        </main>
      </Card>

      <CommandPalette
        open={palette.open}
        onOpenChange={palette.onOpenChange}
        groups={groups}
        placeholder="Szukaj w panelu…"
        emptyText="Nic nie pasuje."
      />
      <ShortcutsHelp
        open={helpOpen}
        onOpenChange={setHelpOpen}
        bindShortcut
        categories={[
          {
            category: "Ogólne",
            items: [
              { label: "Paleta poleceń", shortcut: "mod+k" },
              { label: "Skróty klawiszowe", shortcut: "shift+?" },
            ],
          },
          {
            category: "Przejdź do",
            items: [...visibleSections, ...settingsSections].map((section) => ({
              label: section.label,
              shortcut: section.shortcut,
            })),
          },
        ]}
      />
    </AppShell>
  );
}

/** Przekierowuje pełną nawigacją na wybór konta w Core z powrotem na bieżącą stronę. */
function switchAccount() {
  window.location.assign(switchAccountHref(window.location.pathname, window.location.search));
}

/**
 * Firma, osoba i przełącznik aplikacji (ADR-0118) na górze paska; po zwinięciu znak firmy z pełną nazwą dla
 * czytników ekranu, a pod nim przełącznik.
 */
function SidebarHeader({
  organizationName,
  personName,
  isOwner,
  apps,
  appLinks,
}: Pick<PanelShellProps, "organizationName" | "personName" | "isOwner" | "apps" | "appLinks">) {
  const { collapsed } = useSidebar();
  const switcher = apps && (
    <AppSwitcher
      apps={apps}
      current="portal"
      hrefFor={(app) => appLinks[app]}
      className={collapsed ? undefined : "-my-1.5"}
    />
  );
  if (collapsed) {
    return (
      <div className="flex flex-col items-center gap-2 pt-3 pb-2">
        <Avatar name={organizationName} size="sm" title={organizationName} />
        {switcher}
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2.5 px-3 pt-3 pb-2">
      <AdaptiveMonoriseMark mark="monorise-portal" size={32} alt="" className="mt-0.5" />
      <div className="min-w-0 flex-1">
        {/* Przełącznik tylko w pierwszym wierszu: nazwa firmy i osoba mają pełną szerokość */}
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-wide text-text-tertiary">Panel firmy</p>
          {switcher}
        </div>
        <p className="truncate text-sm font-semibold text-text-primary">{organizationName}</p>
        {personName && (
          <p className="truncate text-xs text-text-secondary">
            {personName}
            {isOwner && " · właściciel"}
          </p>
        )}
      </div>
    </div>
  );
}
