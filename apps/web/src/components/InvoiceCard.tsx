import type { Invoice } from "@monorise-team/sdk";
import { Badge, Button, Card } from "@monorise-team/ui";
import {
  INVOICE_FILES,
  PAYMENT_STATUSES,
  formatAmount,
  formatDay,
  formatPeriod,
  transferLines,
  type TransferLine,
} from "@/lib/billing";
import { CopyButton } from "./CopyButton";
import { Facts } from "./Facts";

/** Faktura za Monorise: stan płatności, dane do przelewu i pliki. Korekta pokazuje różnicę i poprawianą fakturę. */
export function InvoiceCard({ invoice }: { invoice: Invoice }) {
  const status = PAYMENT_STATUSES[invoice.paymentStatus];
  const correction = invoice.kind === "CORRECTION";
  const period = formatPeriod(invoice);
  const transfer = transferLines(invoice);
  const due = invoice.paymentStatus === "DUE" || invoice.paymentStatus === "OVERDUE";
  return (
    <li>
      <Card className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-semibold break-words text-text-primary">{invoice.number}</h2>
          {correction && <Badge tone="neutral">Korekta</Badge>}
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <Facts
          items={[
            [correction ? "Różnica brutto" : "Kwota brutto", formatAmount(invoice.grossMinor, invoice.currency)],
            ...(due && invoice.amountDueMinor !== invoice.grossMinor
              ? [["Do zapłaty po korekcie", formatAmount(invoice.amountDueMinor, invoice.currency)] as const]
              : []),
            ...(period ? [["Okres", period] as const] : []),
            ["Wystawiona", formatDay(invoice.issueDate)],
            ...(invoice.dueDate ? [["Termin płatności", formatDay(invoice.dueDate)] as const] : []),
            ...(invoice.paidDate ? [["Zapłacona", formatDay(invoice.paidDate)] as const] : []),
            ...(invoice.corrects.length > 0
              ? [["Poprawia fakturę", invoice.corrects.map(({ number }) => number).join(", ")] as const]
              : []),
            ...(invoice.correctionReason ? [["Przyczyna", invoice.correctionReason] as const] : []),
            ["Numer KSeF", invoice.ksefNumber],
          ]}
        />
        {transfer && <Transfer lines={transfer} recipient={invoice.seller.name} />}
        {due && !transfer && (
          <p className="text-sm text-text-secondary">Numer konta do przelewu jest na fakturze PDF.</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {INVOICE_FILES.map((file) => (
            <form key={file} method="post" action={`/api/billing/invoices/${invoice.id}/files/${file}/download`}>
              <Button type="submit" variant="secondary" size="sm">
                Pobierz {file.toUpperCase()}
                <span className="sr-only">: {invoice.number}</span>
              </Button>
            </form>
          ))}
          <Button asChild variant="ghost" size="sm">
            <a href={invoice.verificationUrl} target="_blank" rel="noopener noreferrer">
              Sprawdź w KSeF<span className="sr-only">: {invoice.number} (nowa karta)</span>
            </a>
          </Button>
        </div>
      </Card>
    </li>
  );
}

function Transfer({ lines, recipient }: { lines: readonly TransferLine[]; recipient: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-control border border-border-primary p-3 text-sm">
      <h3 className="font-medium text-text-primary">Dane do przelewu</h3>
      <p className="text-text-secondary">Odbiorca: {recipient}</p>
      <dl className="flex flex-col gap-2">
        {lines.map(({ label, value, copy }) => (
          <div key={label} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <div className="min-w-0">
              <dt className="text-xs text-text-tertiary">{label}</dt>
              <dd className="break-words text-text-primary tabular-nums">{value}</dd>
            </div>
            <CopyButton value={copy} label={label} />
          </div>
        ))}
      </dl>
    </div>
  );
}
