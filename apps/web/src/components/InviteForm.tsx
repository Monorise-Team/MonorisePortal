"use client";

import { Banner, Button, ProductIcon, Select, TextField } from "@monorise-team/ui";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { WorkScheduleEditor } from "@/components/WorkScheduleEditor";
import type { InvitationAppOption, InvitationOptions, InvitationRoleOption } from "@/lib/access";
import { IDEMPOTENCY_FIELD } from "@/lib/idempotency";
import { ERROR_MESSAGES, type FormActionResponse } from "@/lib/messages";
import { isProductSlug } from "@/lib/products";
import type { WorkSchedule } from "@/lib/work-schedule";

export interface InviteFormProps {
  options: InvitationOptions;
  companyDefaultSchedule: WorkSchedule | null;
  initialIdempotencyKey: string;
}

interface ScopeChoice {
  value: string;
  label: string;
}

const subscribeNoop = () => () => {};

function scopesForRole(
  role: InvitationRoleOption,
  options: InvitationOptions,
  selectedUnitIds: readonly string[],
): { choices: ScopeChoice[]; defaultValue: string } {
  const choices: ScopeChoice[] = [];
  const allowedUnits = new Set(role.scopes.unitIds);
  const hasUnitPicker = options.units.length > 0;

  if (hasUnitPicker) {
    for (const unit of options.units) {
      if (selectedUnitIds.includes(unit.id) && allowedUnits.has(unit.id)) {
        choices.push({ value: `unit:${unit.id}`, label: `Jednostka: ${unit.name}` });
      }
    }
    if (role.scopes.organization) {
      choices.push({ value: "org", label: "Cała firma" });
    }
    return { choices, defaultValue: choices[0]?.value ?? "" };
  }

  if (role.scopes.organization) {
    choices.push({ value: "org", label: "Cała firma" });
  }
  for (const unitId of role.scopes.unitIds) {
    const name = options.unitNames[unitId];
    if (name) {
      choices.push({ value: `unit:${unitId}`, label: `Jednostka: ${name}` });
    }
  }
  return { choices, defaultValue: choices[0]?.value ?? "" };
}

function serverScopesForApp(app: InvitationAppOption, options: InvitationOptions): ScopeChoice[] {
  const choices: ScopeChoice[] = [];
  const allowsOrg = app.roles.some((role) => role.scopes.organization);
  if (allowsOrg) {
    choices.push({ value: "org", label: "Cała firma" });
  }
  const unitIds = new Set<string>();
  for (const role of app.roles) {
    for (const unitId of role.scopes.unitIds) unitIds.add(unitId);
  }
  for (const unitId of unitIds) {
    const name = options.unitNames[unitId];
    if (name) {
      choices.push({ value: `unit:${unitId}`, label: `Jednostka: ${name}` });
    }
  }
  return choices;
}

function requiredUnitsHint(role: InvitationRoleOption, options: InvitationOptions): string {
  const allowedSet = new Set(role.scopes.unitIds);
  const matching = options.units.filter((unit) => allowedSet.has(unit.id)).map((unit) => unit.name);
  if (matching.length === 0) {
    return "Dla tej roli nie masz dostępnego zakresu w wybranym dziale.";
  }
  return `Aby nadać tę rolę, zaznacz powyżej dział: ${matching.join(", ")}.`;
}

/**
 * Jednoetapowy formularz zaproszenia nowej osoby z opcjonalnym działem, wymiarem pracy, aplikacjami i rolami.
 * Działa bez JavaScriptu (zwykły POST do `/api/invitations`); po hydratacji ukrywa nieistotne wybory
 * i wysyła formularz przez `fetch` z zachowaniem wpisanych wartości przy błędzie.
 */
export function InviteForm({ options, companyDefaultSchedule, initialIdempotencyKey }: InviteFormProps) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [selectedApps, setSelectedApps] = useState<string[]>([]);
  const [roleByApp, setRoleByApp] = useState<Record<string, string>>({});
  const [scopeByApp, setScopeByApp] = useState<Record<string, string>>({});
  const [idempotencyKey, setIdempotencyKey] = useState(initialIdempotencyKey);
  const [scheduleResetKey, setScheduleResetKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasUnitsSection = options.units.length > 0;
  const allowedAppUnitOptions =
    options.appUnitIds === null ? null : options.units.filter((unit) => options.appUnitIds!.includes(unit.id));
  const showAppsSection =
    options.apps.length > 0 && (allowedAppUnitOptions === null || allowedAppUnitOptions.length > 0);
  const appsDisabledByUnit =
    allowedAppUnitOptions !== null && !selectedUnitIds.some((unitId) => options.appUnitIds!.includes(unitId));

  function toggleUnit(unitId: string, checked: boolean) {
    setSelectedUnitIds((prev) =>
      checked ? (prev.includes(unitId) ? prev : [...prev, unitId]) : prev.filter((id) => id !== unitId),
    );
  }

  function toggleApp(product: string, checked: boolean) {
    setSelectedApps((prev) =>
      checked ? (prev.includes(product) ? prev : [...prev, product]) : prev.filter((item) => item !== product),
    );
  }

  function resetForm() {
    setEmail("");
    setFirstName("");
    setLastName("");
    setSelectedUnitIds([]);
    setSelectedApps([]);
    setRoleByApp({});
    setScopeByApp({});
    setScheduleResetKey((prev) => prev + 1);
    setIdempotencyKey(crypto.randomUUID());
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const formData = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/invitations", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as FormActionResponse | null;
      if (response.status === 401 || (payload && !payload.ok && payload.error === "UNAUTHENTICATED")) {
        const location =
          payload && !payload.ok && payload.location ? payload.location : "/api/auth/sign-in?returnTo=/employees";
        window.location.assign(location);
        return;
      }
      if (!response.ok || !payload || !payload.ok) {
        setErrorMessage((payload && !payload.ok ? payload.message : undefined) ?? ERROR_MESSAGES.INTERNAL ?? null);
        // Odmowa: poprawiony formularz to nowe żądanie. Po błędzie serwera klucz zostaje, żeby ponowienie
        // tego samego zaproszenia nie wykonało się dwa razy.
        if (response.status < 500) setIdempotencyKey(crypto.randomUUID());
        return;
      }

      resetForm();
      router.push(payload.location);
      router.refresh();
    } catch {
      setErrorMessage(ERROR_MESSAGES.UNAVAILABLE ?? "Core jest chwilowo niedostępny. Spróbuj za chwilę.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form method="post" action="/api/invitations" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <input type="hidden" name={IDEMPOTENCY_FIELD} value={idempotencyKey} />

      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          name="email"
          type="email"
          label="E-mail"
          required
          autoComplete="off"
          placeholder="jan@acme.pl"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          name="firstName"
          label="Imię"
          required
          autoComplete="off"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
        <TextField
          name="lastName"
          label="Nazwisko"
          required
          autoComplete="off"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
        />
      </div>

      {hasUnitsSection && (
        <fieldset className="flex min-w-0 flex-col gap-2 rounded-control border border-border-primary p-3">
          <legend className="px-1 text-xs font-medium text-text-secondary">Dział</legend>
          <div className="flex flex-col gap-1.5">
            {options.units.map((unit) => (
              <label
                key={unit.id}
                className="flex cursor-pointer items-center gap-2 text-sm text-text-primary"
                style={{ paddingLeft: `${Math.min(unit.depth, 6) * 1.25}rem` }}
              >
                <input
                  type="checkbox"
                  name="unitIds"
                  value={unit.id}
                  checked={selectedUnitIds.includes(unit.id)}
                  onChange={(event) => toggleUnit(unit.id, event.target.checked)}
                  className="size-4 shrink-0 rounded-[4px] border border-border-primary accent-[var(--mr-accent)]"
                />
                <span className="min-w-0 break-words">{unit.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {showAppsSection && (
        <fieldset
          disabled={hydrated && appsDisabledByUnit}
          className="flex min-w-0 flex-col gap-3 rounded-control border border-border-primary p-3 disabled:opacity-60"
        >
          <legend className="px-1 text-xs font-medium text-text-secondary">Aplikacje i role</legend>

          {appsDisabledByUnit && allowedAppUnitOptions && (
            <p className="text-xs text-text-secondary">
              Możesz włączać aplikacje tylko osobom w jednostkach:{" "}
              {allowedAppUnitOptions.map((unit) => unit.name).join(", ")}. Zaznacz jedną z nich powyżej.
            </p>
          )}

          <div className="flex flex-col divide-y divide-border-primary">
            {options.apps.map((app) => {
              const checked = selectedApps.includes(app.product);
              const selectedRoleId = roleByApp[app.product] ?? "";
              const selectedRole = app.roles.find((role) => role.id === selectedRoleId);
              const showRoleControls = !hydrated || checked;
              const serverScopes = !hydrated ? serverScopesForApp(app, options) : [];
              const liveScopes =
                hydrated && selectedRole ? scopesForRole(selectedRole, options, selectedUnitIds) : null;
              const currentScope = liveScopes
                ? liveScopes.choices.some((choice) => choice.value === scopeByApp[app.product])
                  ? scopeByApp[app.product]!
                  : liveScopes.defaultValue
                : (scopeByApp[app.product] ?? serverScopes[0]?.value ?? "");

              return (
                <div key={app.product} className="flex flex-col gap-2 py-2.5 first:pt-0 last:pb-0">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-text-primary">
                    <input
                      type="checkbox"
                      name="apps"
                      value={app.product}
                      checked={checked}
                      onChange={(event) => toggleApp(app.product, event.target.checked)}
                      className="size-4 shrink-0 rounded-[4px] border border-border-primary accent-[var(--mr-accent)]"
                    />
                    {isProductSlug(app.product) && <ProductIcon product={app.product} size={20} alt="" />}
                    <span className="font-medium">{app.name}</span>
                  </label>

                  {showRoleControls && (
                    <div className="flex flex-col gap-2 sm:pl-6">
                      {app.roles.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="flex flex-col gap-1">
                            <Select
                              name={`role.${app.product}`}
                              label={
                                <>
                                  Rola<span className="sr-only"> w {app.name}</span>
                                </>
                              }
                              value={selectedRoleId}
                              onChange={(event) => {
                                const nextRoleId = event.target.value;
                                setRoleByApp((prev) => ({ ...prev, [app.product]: nextRoleId }));
                              }}
                            >
                              <option value="">Bez roli</option>
                              {app.roles.map((role) => (
                                <option key={role.id} value={role.id}>
                                  {role.name}
                                </option>
                              ))}
                            </Select>
                            {hydrated && selectedRole?.description && (
                              <p className="text-xs text-text-tertiary">{selectedRole.description}</p>
                            )}
                          </div>

                          {!hydrated ? (
                            serverScopes.length > 0 && (
                              <Select
                                name={`scope.${app.product}`}
                                label={
                                  <>
                                    Zakres<span className="sr-only"> w {app.name}</span>
                                  </>
                                }
                                defaultValue={serverScopes[0]?.value ?? ""}
                              >
                                {serverScopes.map((choice) => (
                                  <option key={choice.value} value={choice.value}>
                                    {choice.label}
                                  </option>
                                ))}
                              </Select>
                            )
                          ) : selectedRole && liveScopes ? (
                            liveScopes.choices.length > 0 ? (
                              <Select
                                name={`scope.${app.product}`}
                                label={
                                  <>
                                    Zakres<span className="sr-only"> w {app.name}</span>
                                  </>
                                }
                                value={currentScope}
                                onChange={(event) => {
                                  const nextScope = event.target.value;
                                  setScopeByApp((prev) => ({ ...prev, [app.product]: nextScope }));
                                }}
                              >
                                {liveScopes.choices.map((choice) => (
                                  <option key={choice.value} value={choice.value}>
                                    {choice.label}
                                  </option>
                                ))}
                              </Select>
                            ) : (
                              <p className="self-end pb-1 text-xs text-text-secondary">
                                {requiredUnitsHint(selectedRole, options)}
                              </p>
                            )
                          ) : null}
                        </div>
                      )}

                      {hydrated && checked && !selectedRole && (
                        <Banner tone="warning" message={`Bez roli ta osoba zobaczy w ${app.name} „Brak dostępu”.`} />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      )}

      <details key={scheduleResetKey} className="rounded-control border border-border-primary p-3">
        <summary className="cursor-pointer text-xs font-medium text-text-secondary hover:text-text-primary">
          Wymiar pracy
        </summary>
        <div className="mt-3">
          <WorkScheduleEditor
            variant="employee"
            fieldPrefix="workSchedule"
            legend="Wymiar pracy"
            initialSchedule={null}
            companyDefaultSchedule={companyDefaultSchedule}
          />
        </div>
      </details>

      {/* Nad przyciskiem, bo góra długiego formularza bywa poza ekranem */}
      {errorMessage && <Banner tone="danger" message={errorMessage} />}

      <Button type="submit" variant="primary" disabled={submitting} className="self-start">
        {submitting ? "Wysyłanie…" : "Wyślij zaproszenie"}
      </Button>
    </form>
  );
}
