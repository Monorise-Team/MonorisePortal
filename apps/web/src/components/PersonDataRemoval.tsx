import type { DataRequest, Employee } from "@monorise-team/sdk";
import { Button, TextField } from "@monorise-team/ui";
import { IdempotencyField } from "@/components/IdempotencyField";
import { productRemovalText, type DataRemovalOption } from "@/lib/data-removal";

/** „Usuń dane osoby” z wpisaniem imienia i nazwiska (ADR-0120). Zwykły formularz, działa bez JavaScriptu. */
export function PersonDataRemoval({
  employee,
  option,
  usesHiraHr,
}: {
  employee: Employee;
  option: DataRemovalOption;
  usesHiraHr: boolean;
}) {
  const fullName = `${employee.firstName} ${employee.lastName}`;
  return (
    <details className="w-full pt-1">
      <summary className="inline-flex cursor-pointer items-center text-xs font-medium text-danger hover:underline">
        Usuń dane osoby
        <span className="sr-only">: {fullName}</span>
      </summary>
      {option === "still-employed" ? (
        <p className="mt-2 max-w-prose text-xs text-text-secondary">
          Według HiraHR ta osoba nadal pracuje. Najpierw zakończ tam jej umowę, a potem usuń dane tutaj.
        </p>
      ) : (
        <form
          method="post"
          action={`/api/employees/${employee.id}/anonymize`}
          className="mt-2 grid gap-3 rounded-control border border-border-primary p-3"
        >
          <IdempotencyField />
          <div className="grid max-w-prose gap-2 text-xs text-text-secondary">
            <p>
              <strong className="font-medium text-text-primary">Tego nie da się cofnąć.</strong> Imię, nazwisko, e-mail
              i konto znikną we wszystkich aplikacjach. W historii zostanie wpis „Usunięta osoba”.
            </p>
            <p>
              Dane, które firma musi przechowywać z mocy prawa, na przykład akta i czas pracy, zostaną do końca terminu,
              ale można je będzie tylko przeglądać. Potem znikną same.
            </p>
            {usesHiraHr && <p>Dokumenty dodatkowe z HiraHR znikną od razu. Jeśli są potrzebne, najpierw je pobierz.</p>}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <TextField
              name="confirmName"
              size="sm"
              label={`Wpisz „${fullName}”, żeby potwierdzić`}
              required
              maxLength={200}
              autoComplete="off"
            />
            <Button type="submit" variant="danger" size="sm">
              Usuń dane
            </Button>
          </div>
        </form>
      )}
    </details>
  );
}

/** Co każda aplikacja zrobiła z danymi usuniętej osoby. */
export function PersonDataRemovalStatus({ request }: { request: DataRequest }) {
  if (request.products.length === 0) return null;
  return (
    <ul className="grid w-full gap-0.5 text-xs text-text-secondary">
      {request.products.map((item) => (
        <li key={item.product}>{productRemovalText(item)}</li>
      ))}
    </ul>
  );
}
