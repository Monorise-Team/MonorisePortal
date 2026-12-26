import { Banner, Card, CardTitle, EmptyState, ProductIcon } from "@monorise-team/ui";
import { LoadFailed } from "@/components/Notice";
import { PanelCardHeader } from "@/components/PanelCardHeader";
import { StorageMeter } from "@/components/StorageMeter";
import { isProductSlug } from "@/lib/products";
import {
  findStorageUsage,
  formatBytes,
  formatMeasuredAt,
  formatUsagePercent,
  storageNotice,
} from "@/lib/storage-usage";
import { loadOrganizationUsage } from "@/server/page";

/** Wspólne miejsce na pliki firmy (ADR-0121): zajęte i dostępne, z podziałem na aplikacje i datą ich raportu. */
export default async function StoragePage() {
  const loaded = await loadOrganizationUsage();
  if (!loaded.ok) return <LoadFailed code={loaded.code} />;
  const usage = findStorageUsage(loaded.data);
  if (!usage) return <LoadFailed code="NOT_FOUND" />;
  const notice = storageNotice(usage);

  return (
    <>
      {notice && (
        <Banner tone={notice.tone} title={notice.title}>
          {notice.message}
        </Banner>
      )}

      <Card className="p-4">
        <PanelCardHeader>
          <CardTitle>Zajęte miejsce</CardTitle>
        </PanelCardHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-text-secondary">
              <span className="text-2xl font-semibold text-text-primary tabular-nums">{formatBytes(usage.used)}</span> z{" "}
              {formatBytes(usage.limit)}
            </p>
            <p className="text-sm text-text-secondary tabular-nums">{formatUsagePercent(usage.used, usage.limit)}</p>
          </div>
          <StorageMeter usage={usage} />
          <p className="text-xs text-text-tertiary">
            Liczą się załączniki i dokumenty ze wszystkich aplikacji. Przy 80% i 100% Owner i osoby zarządzające firmą
            dostają e-mail.
          </p>
        </div>
      </Card>

      <Card className="p-4">
        <PanelCardHeader>
          <CardTitle>Aplikacje</CardTitle>
        </PanelCardHeader>
        {usage.products.length === 0 ? (
          <EmptyState
            title="Brak plików"
            description="Aplikacja pojawi się tutaj, gdy ktoś z firmy doda w niej pierwszy plik."
          />
        ) : (
          <ul className="divide-y divide-border-primary">
            {usage.products.map((item) => (
              <li key={item.product} className="flex items-center gap-3 py-3 text-sm">
                {isProductSlug(item.product) && <ProductIcon product={item.product} size={28} alt="" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-text-primary">{item.name}</p>
                  <p className="text-xs text-text-tertiary">Stan z {formatMeasuredAt(item.measuredAt)}</p>
                </div>
                <p className="shrink-0 font-medium text-text-primary tabular-nums">{formatBytes(item.used)}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
