import { BILLING_PATH } from "@/lib/billing";
import { field, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/** Dane do faktury firmy (ADR-0127). Uprawnienie `core.billing.manage` i poprawność numeru sprawdza Core. */
export const POST = formAction(BILLING_PATH, async ({ core, form }) => {
  const text = (name: string) => field(form, name) ?? "";
  await core.updateBillingProfile({
    body: {
      legalName: text("legalName"),
      taxId: text("taxId"),
      addressLine1: text("addressLine1"),
      addressLine2: field(form, "addressLine2") ?? null,
      postalCode: text("postalCode"),
      city: text("city"),
      countryCode: text("countryCode"),
      invoiceEmail: text("invoiceEmail"),
    },
  });
  return { ok: "billing-profile-saved" };
});
