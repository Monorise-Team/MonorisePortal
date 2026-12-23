import type { components } from "@monorise-team/sdk";
import { ERROR_MESSAGES, messageFor } from "./messages";
import { productLabel } from "./products";

export type NotificationPreference = components["schemas"]["NotificationPreference"];
export type NotificationCategoryKey = components["schemas"]["NotificationCategoryKey"];

/** Sposób dostarczenia, który osoba włącza osobno dla każdej kategorii (ADR-0124). */
export type NotificationDelivery = "email" | "phone";
export type NotificationPreferenceChange = components["schemas"]["UpdateNotificationPreference"];

export interface NotificationPreferenceGroup {
  id: string;
  label: string;
  product: string | null;
  /** Czy choć jedna kategoria ma powiadomienia na telefon. */
  phone: boolean;
  items: NotificationPreference[];
}

export interface NotificationToggleFeedback {
  tone: "success" | "danger";
  message: string;
}

export const ACCOUNT_SECURITY_GROUP_ID = "account-security";
export const ACCOUNT_SECURITY_GROUP_LABEL = "Konto i bezpieczeństwo";
export const LOCKED_NOTIFICATION_NOTE = "Tych wiadomości nie można wyłączyć, bo dotyczą logowania i bezpieczeństwa.";
export const OWNER_NOTIFICATION_NOTE = "Tych wiadomości nie można wyłączyć, bo jesteś Ownerem firmy.";

const CATEGORY_KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

/** Sprawdza, czy kategorii powiadomień nie można wyłączyć (np. logowanie i bezpieczeństwo). */
export function isLockedNotificationPreference(
  preference: Pick<NotificationPreference, "optional" | "channel">,
): boolean {
  return !preference.optional || preference.channel === "login";
}

/** Stan e-maila albo telefonu; `null`, gdy kategoria nie ma powiadomień na telefon. */
export function deliveryState(
  preference: Pick<NotificationPreference, "enabled" | "pushEnabled">,
  delivery: NotificationDelivery,
): boolean | null {
  return delivery === "email" ? preference.enabled : preference.pushEnabled;
}

/** Dlaczego kategorii nie da się wyłączyć: logowanie i bezpieczeństwo albo wiadomości, które Owner dostaje zawsze. */
export function lockedNotificationNote(preference: Pick<NotificationPreference, "channel">): string {
  return preference.channel === "login" ? LOCKED_NOTIFICATION_NOTE : OWNER_NOTIFICATION_NOTE;
}

/**
 * Grupuje kategorie powiadomień według produktu (albo „Konto i bezpieczeństwo” dla kategorii platformowych).
 * Produkty ustawia alfabetycznie po polskiej nazwie, a grupę konta i bezpieczeństwa na końcu.
 * Wewnątrz grupy najpierw trafiają kategorie opcjonalne, potem obowiązkowe, posortowane po nazwie.
 */
export function groupNotificationPreferences(
  preferences: readonly NotificationPreference[],
): NotificationPreferenceGroup[] {
  const groups = new Map<string, NotificationPreferenceGroup>();

  for (const preference of preferences) {
    const product = preference.product;
    const id = product === null ? ACCOUNT_SECURITY_GROUP_ID : product;
    const label = product === null ? ACCOUNT_SECURITY_GROUP_LABEL : productLabel(product);
    const existing = groups.get(id);
    if (existing) {
      existing.items.push(preference);
      existing.phone ||= preference.pushEnabled !== null;
    } else {
      groups.set(id, { id, label, product, phone: preference.pushEnabled !== null, items: [preference] });
    }
  }

  for (const group of groups.values()) {
    group.items.sort((a, b) => {
      const lockDiff = Number(isLockedNotificationPreference(a)) - Number(isLockedNotificationPreference(b));
      if (lockDiff !== 0) return lockDiff;
      const nameDiff = a.name.localeCompare(b.name, "pl");
      if (nameDiff !== 0) return nameDiff;
      return a.category.localeCompare(b.category);
    });
  }

  return [...groups.values()].sort((a, b) => {
    if (a.product === null && b.product !== null) return 1;
    if (a.product !== null && b.product === null) return -1;
    const labelDiff = a.label.localeCompare(b.label, "pl");
    if (labelDiff !== 0) return labelDiff;
    return a.id.localeCompare(b.id);
  });
}

/** Zwraca bezpieczny klucz kategorii powiadomień ze ścieżki albo `null`, gdy wartość jest nieprawidłowa. */
export function parseNotificationCategory(value: unknown): NotificationCategoryKey | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!CATEGORY_KEY_PATTERN.test(trimmed)) return null;
  return trimmed as NotificationCategoryKey;
}

/** Zmiana z formularza HTML: naciśnięty przycisk wysyła `enabled` (e-mail) albo `pushEnabled` (telefon). */
export function parsePreferenceForm(form: FormData): NotificationPreferenceChange | null {
  const flag = (name: string) => {
    const value = form.get(name);
    return value === "true" ? true : value === "false" ? false : (value ?? undefined);
  };
  return parsePreferenceBody({ enabled: flag("enabled"), pushEnabled: flag("pushEnabled") });
}

/** Zmiana z ciała JSON żądania `PUT`: `enabled` (e-mail), `pushEnabled` (telefon) albo oba pola. */
export function parsePreferenceBody(value: unknown): NotificationPreferenceChange | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { enabled, pushEnabled } = value as Record<string, unknown>;
  if (enabled === undefined && pushEnabled === undefined) return null;
  if (enabled !== undefined && typeof enabled !== "boolean") return null;
  if (pushEnabled !== undefined && typeof pushEnabled !== "boolean") return null;
  return { ...(enabled !== undefined && { enabled }), ...(pushEnabled !== undefined && { pushEnabled }) };
}

/** Podmienia zaktualizowaną kategorię na liście ustawień bez mutowania poprzedniego stanu. */
export function applyNotificationPreferenceUpdate(
  preferences: readonly NotificationPreference[],
  updated: NotificationPreference,
): NotificationPreference[] {
  return preferences.map((item) => (item.category === updated.category ? updated : item));
}

/** Komunikat potwierdzający zmianę ustawienia konkretnej kategorii powiadomień. */
export function notificationToggleSuccessMessage(
  name: string,
  delivery: NotificationDelivery,
  enabled: boolean,
): string {
  const what = delivery === "email" ? "e-maile" : "powiadomienia na telefon";
  return `${enabled ? "Włączono" : "Wyłączono"} ${what}: ${name}.`;
}

/** Czytelny polski komunikat błędu dla zmiany ustawień powiadomień. */
export function notificationErrorMessage(code: string | undefined, detail?: string | null): string {
  const cleaned = detail?.trim();
  if (cleaned) return cleaned;
  if (code === "VALIDATION_FAILED") return "Nie można zmienić tego ustawienia powiadomień.";
  return messageFor(ERROR_MESSAGES, code) ?? ERROR_MESSAGES.INTERNAL ?? "Coś poszło nie tak po naszej stronie.";
}

interface NotificationUpdateEnvelope {
  data?: NotificationPreference | null;
  error?: { code?: string; message?: string } | null;
}

export type NotificationToggleOutcome =
  | { ok: true; preference: NotificationPreference; message: string }
  | { ok: false; unauthenticated: true }
  | { ok: false; unauthenticated: false; message: string };

/** Wysyła żądanie `PUT` do BFF Portalu i zwraca nowy stan kategorii albo komunikat błędu. */
export async function toggleNotificationPreference(
  category: NotificationCategoryKey,
  delivery: NotificationDelivery,
  enabled: boolean,
  fetchFn: typeof fetch = fetch,
): Promise<NotificationToggleOutcome> {
  try {
    const response = await fetchFn(`/api/notifications/${encodeURIComponent(category)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(delivery === "email" ? { enabled } : { pushEnabled: enabled }),
    });
    if (response.status === 401) {
      return { ok: false, unauthenticated: true };
    }
    const payload = (await response.json().catch(() => null)) as NotificationUpdateEnvelope | null;
    if (!response.ok || !payload || payload.error || !payload.data) {
      return {
        ok: false,
        unauthenticated: false,
        message: notificationErrorMessage(payload?.error?.code, payload?.error?.message),
      };
    }
    return {
      ok: true,
      preference: payload.data,
      message: notificationToggleSuccessMessage(payload.data.name, delivery, enabled),
    };
  } catch {
    return {
      ok: false,
      unauthenticated: false,
      message: notificationErrorMessage("UNAVAILABLE"),
    };
  }
}
