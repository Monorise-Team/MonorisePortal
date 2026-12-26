import { AdaptiveMonoriseMark, Banner, Button, Card, CardTitle, ProductIcon } from "@monorise-team/ui";
import { IdempotencyField } from "@/components/IdempotencyField";
import { LoadFailed, Notice } from "@/components/Notice";
import { PanelCardHeader } from "@/components/PanelCardHeader";
import {
  canDownload,
  exportNotice,
  formatExportTime,
  nextExportAt,
  type DataExport,
  type DataExportPart,
} from "@/lib/data-exports";
import { isProductSlug } from "@/lib/products";
import { formatBytes } from "@/lib/storage-usage";
import { load, requirePageSession } from "@/server/page";

/** Eksport wszystkich danych firmy (ADR-0120), tylko dla Ownera. Zwykłe formularze, działa bez JavaScriptu. */
export default async function DataExportPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [{ ok, error }, { core }] = await Promise.all([searchParams, requirePageSession()]);
  const loaded = await load(() => core.listDataExports({ query: { limit: 20 } }));
  if (!loaded.ok) return <LoadFailed code={loaded.code} />;

  const exports = loaded.data.items;
  const active = exports.filter((item) => item.status !== "EXPIRED");
  const expired = exports.filter((item) => item.status === "EXPIRED");
  const nextAt = nextExportAt(exports);

  return (
    <>
      <Notice ok={ok} error={error} />

      <Card className="p-4">
        <PanelCardHeader>
          <CardTitle>Nowy eksport</CardTitle>
        </PanelCardHeader>
        <div className="flex flex-col gap-3 text-sm text-text-secondary">
          <p className="max-w-prose">
            Każda aplikacja przygotuje archiwum ZIP z danymi firmy: tabele CSV do otwarcia w Excelu, te same dane w JSON
            dla innych programów i dołączone pliki. Opis zawartości jest w pliku README.txt.
          </p>
          <p className="max-w-prose">
            Archiwa zawierają też dane wrażliwe, na przykład umowy i wynagrodzenia. Trzymaj je w bezpiecznym miejscu.
          </p>
          {nextAt ? (
            <p>Kolejny eksport możesz zlecić od {formatExportTime(nextAt)}.</p>
          ) : (
            <form method="post" action="/api/organization/data-exports">
              <IdempotencyField />
              <Button type="submit" variant="primary" size="sm">
                Przygotuj eksport
              </Button>
            </form>
          )}
        </div>
      </Card>

      {active.map((item) => (
        <ActiveExport key={item.id} item={item} />
      ))}

      {expired.length > 0 && (
        <Card className="p-4">
          <PanelCardHeader>
            <CardTitle>Wcześniejsze eksporty</CardTitle>
          </PanelCardHeader>
          <ul className="divide-y divide-border-primary text-sm">
            {expired.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
                <span className="text-text-primary">{formatExportTime(item.createdAt)}</span>
                <span className="text-text-tertiary">Pliki usunięte</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function ActiveExport({ item }: { item: DataExport }) {
  const notice = exportNotice(item);
  return (
    <Card className="p-4">
      <PanelCardHeader>
        <CardTitle className="overflow-visible whitespace-normal">
          Eksport z {formatExportTime(item.createdAt)}
        </CardTitle>
      </PanelCardHeader>
      <div className="flex flex-col gap-3">
        {notice && (
          <Banner tone={notice.tone} title={notice.title}>
            {notice.message}
          </Banner>
        )}
        <ul className="divide-y divide-border-primary">
          {item.parts.map((part) => (
            <li key={part.product ?? "core"} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 text-sm">
              <PartIcon product={part.product} />
              <div className="min-w-36 flex-1">
                <p className="font-medium text-text-primary">{part.name}</p>
                <p className="text-xs text-text-tertiary">{part.completedAt ? "Gotowe" : "W przygotowaniu"}</p>
              </div>
              <PartFiles exportId={item.id} part={part} downloadable={canDownload(item)} />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

/** Część Core („Firma i pracownicy”) ma znak Monorise, a nieznany produkt nie ma żadnego. */
function PartIcon({ product }: { product: string | null }) {
  if (product === null) return <AdaptiveMonoriseMark mark="monorise-portal" size={28} alt="" />;
  return isProductSlug(product) ? <ProductIcon product={product} size={28} alt="" /> : null;
}

/** Pliki jednej aplikacji. Adres pobrania powstaje dopiero po kliknięciu, dlatego przycisk jest formularzem. */
function PartFiles({
  exportId,
  part,
  downloadable,
}: {
  exportId: string;
  part: DataExportPart;
  downloadable: boolean;
}) {
  if (part.files.length === 0) return null;
  return (
    <ul className="ml-auto flex shrink-0 flex-col items-end gap-1.5">
      {part.files.map((file) => (
        <li key={file.id} className="flex items-center gap-3">
          <span className="text-xs text-text-secondary tabular-nums">{formatBytes(file.sizeBytes)}</span>
          {downloadable && (
            <form method="post" action={`/api/organization/data-exports/${exportId}/files/${file.id}/download`}>
              <Button type="submit" variant="secondary" size="sm">
                Pobierz
                <span className="sr-only">: {file.name}</span>
              </Button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
