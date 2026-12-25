import { BILLING_PATH, isInvoiceFile } from "@/lib/billing";
import { isId } from "@/lib/ids";
import { InvalidForm, formAction } from "@/server/form";

export const dynamic = "force-dynamic";

/**
 * Pobranie pliku faktury (ADR-0127). Core wydaje adres ważny 5 minut dopiero po kliknięciu, a Portal tylko do niego
 * przekierowuje, więc adresu nie ma w kodzie strony.
 */
export const POST = async (request: Request, { params }: { params: Promise<{ invoiceId: string; file: string }> }) => {
  const { invoiceId, file } = await params;
  return formAction(BILLING_PATH, async ({ core }) => {
    if (!isId(invoiceId) || !isInvoiceFile(file)) throw new InvalidForm("file");
    const download = await core.createInvoiceDownload({ path: { invoiceId, file } });
    return { external: download.url };
  })(request);
};
