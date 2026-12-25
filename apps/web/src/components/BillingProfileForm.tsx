"use client";

import type { BillingProfile } from "@monorise-team/sdk";
import { Banner, Button, Select, TextField } from "@monorise-team/ui";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { countryOptions } from "@/lib/billing";
import { ERROR_MESSAGES, type FormActionResponse } from "@/lib/messages";

const ACTION = "/api/billing/profile";

/**
 * Dane, na które wystawiamy firmie fakturę (ADR-0127). Bez JavaScriptu to zwykły formularz, a z nim błąd nie kasuje
 * wpisanych pól.
 */
export function BillingProfileForm({ profile }: { profile: BillingProfile | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const body = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(ACTION, { method: "POST", headers: { Accept: "application/json" }, body });
      const result = (await response.json().catch(() => null)) as FormActionResponse | null;
      if (result?.ok) {
        router.push(result.location);
        router.refresh();
      } else if (result?.location) {
        window.location.assign(result.location);
      } else {
        setError(result?.message ?? ERROR_MESSAGES.INTERNAL!);
      }
    } catch {
      setError(ERROR_MESSAGES.UNAVAILABLE!);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form method="post" action={ACTION} onSubmit={handleSubmit} className="flex flex-col gap-3 sm:max-w-xl">
      <TextField
        name="legalName"
        label="Pełna nazwa firmy"
        defaultValue={profile?.legalName}
        required
        maxLength={300}
        autoComplete="organization"
      />
      <TextField
        name="taxId"
        label="NIP albo numer VAT UE"
        hint="Numer VAT UE z prefiksem kraju, np. DE123456789."
        defaultValue={profile?.taxId}
        required
        maxLength={30}
        autoComplete="off"
      />
      <TextField
        name="addressLine1"
        label="Ulica i numer"
        defaultValue={profile?.addressLine1}
        required
        maxLength={200}
        autoComplete="address-line1"
      />
      <TextField
        name="addressLine2"
        label="Dalsza część adresu (opcjonalnie)"
        defaultValue={profile?.addressLine2 ?? undefined}
        maxLength={200}
        autoComplete="address-line2"
      />
      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <TextField
          name="postalCode"
          label="Kod pocztowy"
          defaultValue={profile?.postalCode}
          required
          maxLength={20}
          autoComplete="postal-code"
        />
        <TextField
          name="city"
          label="Miejscowość"
          defaultValue={profile?.city}
          required
          maxLength={100}
          autoComplete="address-level2"
        />
      </div>
      <Select name="countryCode" label="Kraj" defaultValue={profile?.countryCode ?? "PL"} autoComplete="country">
        {countryOptions(profile?.countryCode).map(({ code, name }) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </Select>
      <TextField
        name="invoiceEmail"
        type="email"
        label="E-mail do faktur"
        hint="Na ten adres wyślemy fakturę, np. do biura rachunkowego."
        defaultValue={profile?.invoiceEmail}
        required
        maxLength={254}
        autoComplete="off"
      />
      {error && <Banner tone="danger" message={error} />}
      <Button type="submit" variant="primary" className="self-start" disabled={submitting}>
        {submitting ? "Zapisuję…" : "Zapisz dane do faktury"}
      </Button>
    </form>
  );
}
