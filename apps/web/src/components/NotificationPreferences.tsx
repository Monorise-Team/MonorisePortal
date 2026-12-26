"use client";

import { Banner, Button, Card, CardTitle, EmptyState, Switch } from "@monorise-team/ui";
import { PanelCardHeader } from "./PanelCardHeader";
import { useId, useMemo, useState } from "react";
import {
  applyNotificationPreferenceUpdate,
  deliveryState,
  groupNotificationPreferences,
  isLockedNotificationPreference,
  lockedNotificationNote,
  toggleNotificationPreference,
  type NotificationDelivery,
  type NotificationPreference,
  type NotificationToggleFeedback,
} from "@/lib/notifications";

interface NotificationPreferencesProps {
  initialPreferences: NotificationPreference[];
  initialFeedback?: NotificationToggleFeedback | null;
}

const DELIVERIES: readonly { id: NotificationDelivery; label: string; field: string }[] = [
  { id: "email", label: "E-mail", field: "enabled" },
  { id: "phone", label: "Telefon", field: "pushEnabled" },
];
const DELIVERY_COLUMN = "flex w-14 justify-center";

interface PreferenceRowProps {
  item: NotificationPreference;
  /** Karta produktu z powiadomieniami na telefon ma dwie kolumny, a pozostałe sam e-mail. */
  phoneColumn: boolean;
  pending: boolean;
  onToggle: (delivery: NotificationDelivery, checked: boolean) => void;
}

function PreferenceRow({ item, phoneColumn, pending, onToggle }: PreferenceRowProps) {
  const id = useId();
  const locked = isLockedNotificationPreference(item);
  const deliveries = DELIVERIES.filter(({ id: delivery }) => delivery === "email" || phoneColumn);

  return (
    <form method="post" action={`/api/notifications/${encodeURIComponent(item.category)}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">
          <label
            id={`${id}-name`}
            htmlFor={phoneColumn ? undefined : `${id}-switch-email`}
            className="block text-sm text-text-secondary"
          >
            {item.name}
          </label>
          <p id={`${id}-description`} className="mt-0.5 text-xs text-text-tertiary">
            {item.description}
            {locked && <span className="mt-1 block text-text-secondary">{lockedNotificationNote(item)}</span>}
          </p>
        </div>
        <div className="ml-auto flex shrink-0">
          {deliveries.map(({ id: delivery, label }) => {
            const checked = deliveryState(item, delivery);
            return (
              <span key={delivery} className={DELIVERY_COLUMN}>
                {checked !== null && (
                  <>
                    <span id={`${id}-${delivery}`} className="sr-only">
                      {label}
                    </span>
                    <Switch
                      id={`${id}-switch-${delivery}`}
                      aria-labelledby={`${id}-name ${id}-${delivery}`}
                      aria-describedby={`${id}-description`}
                      checked={locked || checked}
                      disabled={locked || pending}
                      aria-busy={pending || undefined}
                      onCheckedChange={(next) => onToggle(delivery, next)}
                    />
                  </>
                )}
              </span>
            );
          })}
        </div>
      </div>
      {!locked && (
        <noscript>
          <div className="mt-2 flex justify-end gap-2">
            {deliveries.map(({ id: delivery, label, field }) => {
              const checked = deliveryState(item, delivery);
              return checked === null ? null : (
                <Button
                  key={delivery}
                  type="submit"
                  name={field}
                  value={checked ? "false" : "true"}
                  variant="outline"
                  size="sm"
                >
                  {checked ? "Wyłącz" : "Włącz"}: {label}
                  <span className="sr-only">, {item.name}</span>
                </Button>
              );
            })}
          </div>
        </noscript>
      )}
    </form>
  );
}

/**
 * Lista ustawień powiadomień e-mail i na telefon z podziałem na produkty oraz konto i bezpieczeństwo.
 * Z JavaScriptem przełączniki zapisują zmianę przez `PUT`; bez JavaScriptu każdy opcjonalny wiersz
 * udostępnia przyciski formularza `POST` na tę samą trasę BFF.
 */
export function NotificationPreferences({ initialPreferences, initialFeedback = null }: NotificationPreferencesProps) {
  const [preferences, setPreferences] = useState<NotificationPreference[]>(initialPreferences);
  const [pendingCategories, setPendingCategories] = useState<ReadonlySet<string>>(() => new Set());
  const [feedback, setFeedback] = useState<NotificationToggleFeedback | null>(initialFeedback);

  const groups = useMemo(() => groupNotificationPreferences(preferences), [preferences]);

  async function handleToggle(item: NotificationPreference, delivery: NotificationDelivery, nextEnabled: boolean) {
    if (isLockedNotificationPreference(item) || pendingCategories.has(item.category)) return;

    setPendingCategories((prev) => {
      const next = new Set(prev);
      next.add(item.category);
      return next;
    });
    setFeedback(null);

    const outcome = await toggleNotificationPreference(item.category, delivery, nextEnabled);

    setPendingCategories((prev) => {
      const next = new Set(prev);
      next.delete(item.category);
      return next;
    });

    if (!outcome.ok) {
      if (outcome.unauthenticated) {
        window.location.assign("/api/auth/sign-in?returnTo=/settings/notifications");
        return;
      }
      setFeedback({ tone: "danger", message: outcome.message });
      return;
    }

    setPreferences((prev) => applyNotificationPreferenceUpdate(prev, outcome.preference));
    setFeedback({ tone: "success", message: outcome.message });
  }

  return (
    <>
      {feedback && <Banner tone={feedback.tone} message={feedback.message} />}

      {groups.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            title="Brak ustawień powiadomień"
            description="Twoja firma nie ma jeszcze aktywnych kategorii powiadomień do ustawienia."
          />
        </Card>
      ) : (
        groups.map((group) => (
          <Card key={group.id} className="p-4">
            <PanelCardHeader className="flex-wrap">
              <CardTitle>{group.label}</CardTitle>
              {group.phone && (
                <div className="ml-auto flex shrink-0 text-xs text-text-tertiary" aria-hidden>
                  {DELIVERIES.map(({ id, label }) => (
                    <span key={id} className={DELIVERY_COLUMN}>
                      {label}
                    </span>
                  ))}
                </div>
              )}
            </PanelCardHeader>
            {group.phone && (
              <p className="pt-3 text-xs text-text-tertiary">
                Powiadomienia na telefon działają, gdy włączysz je w aplikacji {group.label} na telefonie.
              </p>
            )}
            <ul className="divide-y divide-border-primary">
              {group.items.map((item) => (
                <li key={item.category} className="py-3">
                  <PreferenceRow
                    item={item}
                    phoneColumn={group.phone}
                    pending={pendingCategories.has(item.category)}
                    onToggle={(delivery, checked) => void handleToggle(item, delivery, checked)}
                  />
                </li>
              ))}
            </ul>
          </Card>
        ))
      )}
    </>
  );
}
