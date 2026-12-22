import type { AppAccess } from "@monorise-team/sdk";
import { Badge, Button, ProductIcon, Select } from "@monorise-team/ui";
import { IdempotencyField } from "@/components/IdempotencyField";
import { isProductSlug, productLabel } from "@/lib/products";

export interface EmployeeAppsProps {
  employeeName: string;
  accountId: string;
  canGrantNew: boolean;
  isSignedInOwner: boolean;
  accesses: readonly AppAccess[];
  activeCompanyProducts: readonly string[];
  canViewRoles: boolean;
  validRoleProducts: ReadonlySet<string>;
}

/**
 * Sekcja „Aplikacje (n)” na liście pracowników: podgląd i odbieranie dostępów oraz włączanie kolejnych aplikacji firmy.
 */
export function EmployeeApps({
  employeeName,
  accountId,
  canGrantNew,
  isSignedInOwner,
  accesses,
  activeCompanyProducts,
  canViewRoles,
  validRoleProducts,
}: EmployeeAppsProps) {
  const sortedAccesses = [...accesses].sort((a, b) =>
    productLabel(a.product).localeCompare(productLabel(b.product), "pl"),
  );
  const grantedProducts = new Set(sortedAccesses.map((item) => item.product));
  const availableProducts = activeCompanyProducts.filter((product) => !grantedProducts.has(product));
  const count = isSignedInOwner ? activeCompanyProducts.length : sortedAccesses.length;

  return (
    <details className="w-full pt-1">
      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-text-secondary hover:text-text-primary">
        Aplikacje ({count})<span className="sr-only">: {employeeName}</span>
      </summary>
      {isSignedInOwner ? (
        <p className="mt-2 text-xs text-text-secondary">Właściciel firmy ma dostęp do wszystkich aplikacji firmy.</p>
      ) : (
        <div className="mt-2 flex flex-col gap-3">
          {sortedAccesses.length === 0 ? (
            <p className="text-xs text-text-tertiary">Ta osoba nie ma jeszcze dostępu do żadnej aplikacji.</p>
          ) : (
            <ul className="divide-y divide-border-primary rounded-control border border-border-primary">
              {sortedAccesses.map((item) => {
                const name = productLabel(item.product);
                const missingRole = canViewRoles && !validRoleProducts.has(item.product);
                return (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      {isProductSlug(item.product) && <ProductIcon product={item.product} size={20} alt="" />}
                      <span className="text-text-primary">{name}</span>
                      {missingRole && <Badge tone="warning">bez roli</Badge>}
                    </div>
                    <form method="post" action={`/api/app-access/${item.id}/revoke`}>
                      <input type="hidden" name="back" value="/employees" />
                      <Button type="submit" variant="ghost" size="sm">
                        Odbierz
                        <span className="sr-only">
                          {" "}
                          {name}: {employeeName}
                        </span>
                      </Button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}

          {canGrantNew && availableProducts.length > 0 && (
            <form method="post" action="/api/app-access" className="flex flex-wrap items-end gap-2">
              <IdempotencyField />
              <input type="hidden" name="back" value="/employees" />
              <input type="hidden" name="accountId" value={accountId} />
              <Select
                name="product"
                label={
                  <>
                    Włącz aplikację<span className="sr-only"> dla {employeeName}</span>
                  </>
                }
                required
                defaultValue=""
                className="sm:min-w-48"
              >
                <option value="" disabled>
                  Wybierz aplikację
                </option>
                {availableProducts.map((product) => (
                  <option key={product} value={product}>
                    {productLabel(product)}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="outline" size="sm">
                Włącz
              </Button>
            </form>
          )}
        </div>
      )}
    </details>
  );
}
