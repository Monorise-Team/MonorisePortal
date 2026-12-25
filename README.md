# MonorisePortal

Panel klienta Monorise (`portal.monorise.studio`): Owner i administratorzy firmy zarządzają w nim firmą i domenami, pracownikami i zaproszeniami, strukturą firmy, rolami i uprawnieniami oraz dostępem do aplikacji. Portal nie ma własnej bazy: wszystko robi przez API MonoriseCore, a logowanie idzie kontem Monorise przez MonoriseCore. Decyzje: ADR-0050, ADR-0072, ADR-0098 i opis repozytoriów w MonoriseDocumentation.

## Ekrany pierwszej wersji

- **Firma** (`/`) — nazwa i stan firmy, zmiana nazwy firmy, strefa czasowa i domyślny wymiar pracy firmy, lista domen e-mail ze statusem weryfikacji, dodawanie domen, instrukcja rekordu DNS TXT ze sprawdzaniem DNS (lokalnie także „Potwierdź bez DNS”), zmiana głównej domeny, usuwanie niegłównych domen, karta „Bezpieczeństwo logowania” z przełącznikiem „Wymagaj MFA od wszystkich” (ADR-0117; zmienia tylko właściciel, pozostali widzą stan) oraz przekazanie roli właściciela innej osobie z aktywnym kontem.
- **Pracownicy** (`/employees`) — lista pracowników z ich statusem, informacją o koncie i skrótem wymiaru pracy, edycja danych pracownika (imię, nazwisko, stanowisko, wymiar pracy z gotowymi ustawieniami i przeliczeniem etatu oraz służbowy e-mail dla osób bez konta), wyłączanie i ponowne włączanie kont logowania, stan drugiego składnika logowania („MFA włączone”, „bez MFA — wymagane”, „bez MFA”) i „Zresetuj MFA” z potwierdzeniem (osoba dostaje e-mail i ustawia MFA od nowa), „Usuń dane osoby” z wpisaniem imienia i nazwiska oraz stanem w każdej aplikacji (ADR-0120), włączanie i odbieranie dostępu do aplikacji firmy także dla zaproszonych osób (z oznaczeniem „bez roli”), oczekujące zaproszenia ze stanem wysyłki e-maila (w kolejce, ponawiana wysyłka, wysłane z godziną albo błąd wysyłki z podpowiedzią), ich ponowne wysłanie i cofnięcie oraz jednoetapowe zapraszanie nowych osób (od razu z działem, wymiarem pracy, aplikacjami i rolami) lub pracowników bez konta.
- **Struktura** (`/structure` i `/structure/[unitId]`) — drzewo oddziałów, działów i zespołów, dodawanie jednostek, zmiana nazwy, przypisywanie członków i kierowników oraz archiwizacja jednostki.
- **Role** (`/roles` i `/roles/[roleId]`) — gotowe role Core i produktów oraz własne role firmy, tworzenie kopii roli, zmiana nazwy, opisu i uprawnień własnej roli, przypisywanie (także osobom z wysłanym zaproszeniem) i odbieranie ról w firmie albo w wybranej jednostce oraz archiwizacja własnej roli.
- **Aplikacje** (`/apps`) — aktywne i historyczne uprawnienia firmy do produktów (np. TimoTime) oraz nadawanie i odbieranie dostępu pracownikom z aktywnym lub zaproszonym kontem.
- **Rozliczenia** (`/billing`, tylko z uprawnieniem do faktur) — faktury za Monorise z KSeF (ADR-0127): kwota, okres, termin i stan płatności, dane do przelewu z przyciskami „Kopiuj” (numer konta, kwota po korektach, numer KSeF jako tytuł), pobieranie PDF, XML i UPO oraz „Sprawdź w KSeF”. Korekta jest osobną pozycją z różnicą kwoty. Na dole są dane do faktury. Adres pliku powstaje dopiero po kliknięciu i jest ważny 5 minut.
- **Dziennik** (`/audit`) — dziennik zdarzeń firmy od najnowszych z filtrowaniem (osoba, zdarzenie, typ zasobu, zakres dat), rozwijanymi szczegółami (`metadata` oczyszczone przez Core) i stronicowaniem kursorem.
- **Ustawienia** (`/settings`) — jedno miejsce z sekcjami: **Wygląd** (`/settings`, lokalne ustawienia motywu i tła w przeglądarce), **Powiadomienia** (`/settings/notifications`, ustawienia powiadomień e-mail i na telefon zalogowanej osoby pogrupowane według produktów oraz grupy „Konto i bezpieczeństwo”, z osobnym włączaniem e-maila i telefonu w opcjonalnych kategoriach (kolumna „Telefon” tylko w produktach z powiadomieniami push, ADR-0124) oraz zablokowanymi wiadomościami o logowaniu i bezpieczeństwie; stary adres `/notifications` przekierowuje tutaj), **Dni wolne** (`/settings/days-off`, wspólny kalendarz polskich świąt ustawowych i dni wolnych wyznaczonych przez firmę z przełącznikiem bieżącego i kolejnego roku, podpowiedzią o świętach przypadających w sobotę z art. 130 § 2 KP oraz dodawaniem i usuwaniem dni wolnych firmy), **Miejsce na pliki** (`/settings/storage`, tylko dla Ownera i osób z `core.organization.manage` w całej firmie: zajęte miejsce ze wspólnego limitu firmy, podział na aplikacje z datą ich ostatniego raportu i podpowiedź przy 80% i 100%, ADR-0121), **Eksport danych** (`/settings/data-export`, tylko dla właściciela: zlecenie eksportu raz na 24 godziny, stan każdej aplikacji i pliki do pobrania przez 7 dni; adres pliku powstaje dopiero po kliknięciu i jest ważny 5 minut, ADR-0120) i **Dostęp serwisowy** (`/settings/support-access`, tylko dla właściciela: czasowy wgląd zespołu Monorise w wybrane aplikacje, historia każdego dostępu i odwołanie; dostęp awaryjny z powodem i dwiema osobami z Monorise, bez przycisku odwołania, ADR-0119).

Po zakończeniu umowy na każdej stronie jest pasek z terminem usunięcia danych firmy (ADR-0120). Właściciel ma w nim przejście do eksportu.

## Co jest potrzebne do zmiany

Portal ukrywa formularze tam, gdzie z góry wiadomo, że nie da się wykonać akcji, ale każdą zmianę ostatecznie sprawdza Core. Gdy brakuje uprawnienia do odczytu wybranej listy lub fragmentu strony, Portal wyświetla komunikat „Nie masz uprawnienia, żeby to zobaczyć.”.

| Działanie                                                                                         | Wymagane uprawnienie w Core                                                                     |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Dane firmy (zmiana nazwy, strefa czasowa, domyślny wymiar pracy), dni wolne firmy i domeny e-mail | `core.organization.manage` w całej firmie albo właściciel                                       |
| Przekazanie roli właściciela                                                                      | Tylko właściciel firmy                                                                          |
| Wymóg MFA od wszystkich                                                                           | Tylko właściciel firmy                                                                          |
| Pracownicy (edycja danych i wymiaru pracy, wyłączanie i włączanie kont) i zaproszenia             | `core.employees.manage` w całej firmie albo właściciel                                          |
| Stan i reset MFA pracownika (nie sobie i nie właścicielowi)                                       | `core.employees.manage` obejmujące jednostki pracownika (albo w całej firmie) lub właściciel    |
| Usunięcie danych osoby i jego stan                                                                | `core.employees.manage` w całej firmie albo właściciel                                          |
| Struktura firmy (jednostki i członkostwa)                                                         | `core.structure.manage` (dla jednostki, jednostki nadrzędnej albo całej firmy) albo właściciel  |
| Role (tworzenie, edycja uprawnień, archiwizacja)                                                  | `core.roles.manage` w całej firmie albo właściciel                                              |
| Przypisania ról (nadanie i odebranie)                                                             | `core.roles.assign` w docelowym zakresie oraz posiadanie nadawanych uprawnień (albo właściciel) |
| Dostęp do aplikacji (nadanie i odebranie)                                                         | `core.app_access.manage` obejmujące jednostki pracownika (albo w całej firmie) lub właściciel   |
| Faktury za Monorise (odczyt i pobieranie)                                                         | `core.billing.read` w całej firmie albo właściciel                                              |
| Dane do faktury (zmiana)                                                                          | `core.billing.manage` w całej firmie albo właściciel                                            |
| Dziennik zdarzeń (odczyt)                                                                         | `core.audit.read` w całej firmie albo właściciel                                                |
| Ustawienia powiadomień e-mail (własne konto)                                                      | Zalogowane konto w bieżącej firmie (bez dodatkowych uprawnień administratora)                   |

## Rozliczenia

Faktury dodaje zespół Monorise w MonoriseAdmin, a osoby od rozliczeń dostają wtedy e-mail z linkiem do `/billing`. Gotowa rola „Rozliczenia” daje tylko faktury i dane do faktury, bez władzy nad pracownikami.

Przykład: księgowa Ewa z Acme ma rolę „Rozliczenia”. Dostaje e-mail o fakturze na 1230 zł, otwiera Portal, kopiuje dane do przelewu i pobiera PDF. Tydzień później przychodzi korekta na -246 zł, więc przy fakturze widać „Do zapłaty po korekcie: 984,00 zł”.

Stan płatności i kwotę po korektach liczy Core, a wpłatę zaznacza zespół Monorise. Teksty i dane do przelewu są w `apps/web/src/lib/billing.ts`.

## Usunięcie danych osoby

Na ekranie **Pracownicy** przy osobie bez działającego konta jest „Usuń dane osoby” (ADR-0120). Najpierw trzeba więc wyłączyć konto, a w firmie z HiraHR także zakończyć umowę. Tego nie da się cofnąć, dlatego formularz prosi o wpisanie imienia i nazwiska.

Przykład: Jan nie pracuje już w Acme. Anna wyłącza konto Jana, wybiera „Usuń dane osoby” i wpisuje „Jan Kowalski”. Na liście zostaje „Usunięta osoba #1”, a pod spodem stan w każdej aplikacji: „KivoTasks: dane usunięte.” albo „HiraHR przechowuje akta pracownicze do 31 grudnia 2036, bo wymaga tego prawo.”.

Warunki sprawdza Core (`POST /core/v1/employees/{id}/anonymize`), a stan pochodzi z `GET /core/v1/data-requests`. Teksty i warunki widoczności są w `apps/web/src/lib/data-removal.ts`.

## Logowanie telefonu

„Zaloguj telefon” w stopce paska bocznego i w palecie poleceń prowadzi na stronę konta Monorise w Core, od razu do sekcji z kodem QR (ADR-0126). Portal nie zna kodu ani go nie pokazuje. Udane logowanie i odrzucony numer są w dzienniku firmy.

## Przełącznik aplikacji

Obok nazwy firmy na górze paska bocznego jest siatka kafli z aplikacjami, z których osoba może korzystać (ADR-0118, `AppSwitcher` z `@monorise-team/ui`). Lista pochodzi z `GET /core/v1/me` (`apps`), a adresy z `@monorise-team/config/apps`: lokalne dla `*.localhost`, produkcyjne dla `portal.monorise.studio`. Link prowadzi przez logowanie aplikacji z `login_hint`, więc osoba zostaje na tym samym koncie. W środowisku podglądu adresów aplikacji jeszcze nie ma, więc przełącznik się nie pokazuje. Nie pokazuje się też, gdy osoba ma tylko Portal.

## Skróty klawiszowe

- `⌘K` / `Ctrl+K` — paleta poleceń
- `Shift+?` — podgląd skrótów klawiszowych
- `g f` — Firma, `g p` — Pracownicy, `g s` — Struktura, `g r` — Role, `g a` — Aplikacje, `g l` — Rozliczenia i `g d` — Dziennik (gdy osoba ma dostęp), `g o` — Ustawienia, `g w` — Wygląd, `g n` — Powiadomienia, `g k` — Dni wolne

## Jak działa sesja

Logowanie i sesja opierają się na zaszyfrowanym ciasteczku `HttpOnly` (ADR-0098, `@monorise-team/auth/next` w trybie `cookie`):

1. Żądania do stron przechodzą przez `apps/web/src/proxy.ts`, które odświeża wygasającą sesję przed wyrenderowaniem Server Componentu i przekazuje nowe ciasteczko w odpowiedzi oraz do samego żądania.
2. Formularze HTML wysyłają `POST` na route handlery w `apps/web/src/app/api/**/route.ts` opakowane w `formAction` (`apps/web/src/server/form.ts`), które uwierzytelniają żądanie przez `withAuth` (sesja z ciasteczka i ochrona CSRF) i wykonują zmianę w Core przez `@monorise-team/sdk` (z automatycznym ponawianiem przy przejściowych błędach i stałym nagłówkiem `Idempotency-Key` z formularza dla operacji tworzących).
3. Po wykonaniu akcji handler zwraca przekierowanie `303` z parametrem `?ok=` albo `?error=`, a przy odmowie z Core zapisuje także krótkotrwałe ciasteczko `portal-error-detail` (ważne 30 s), żeby wyświetlić dokładny powód odmowy na stronie powrotu.

## Uruchomienie lokalne

Potrzebne: Node.js 24 (`.nvmrc`), pnpm 11 oraz działający lokalnie [MonoriseCore](https://github.com/Monorise-Team/MonoriseCore) (logowanie na `localhost:3100` i Core API na `localhost:3200`).

```bash
# raz: dostęp do paczek @monorise-team/* w GitHub Packages
gh auth refresh -h github.com -s read:packages
export GITHUB_PACKAGES_TOKEN=$(gh auth token)

# raz, w MonoriseCore: klient OAuth monorise-portal i sekret (apps/auth/.data/oauth-clients.json)
pnpm oauth:seed

pnpm install
pnpm setup:env          # apps/web/.env.local; sekret monorise-portal bierze z MonoriseCore
pnpm dev                # http://portal.localhost:3400
```

Jeśli repozytorium albo git worktree nie leży obok katalogu `MonoriseCore`, wskaż plik z sekretami OAuth Core przez zmienną `CORE_OAUTH_SECRETS_FILE`, na przykład:

```bash
CORE_OAUTH_SECRETS_FILE=/sciezka/do/MonoriseCore/apps/auth/.data/oauth-clients.json pnpm setup:env
```

## Kontener dla serwerów

Panel działa na serwerach jako obraz kontenera (ADR-0125). Workflow `Containers` buduje go wspólnym przepisem z [Monorise-Team/.github](https://github.com/Monorise-Team/.github/tree/main/containers) i uruchamia z ustawieniami produkcyjnymi. Ustawienia próby są w `apps/web/container.json`.

- Obraz nie zawiera adresów ani sekretów: serwer bierze je ze zmiennych środowiskowych.
- Wymagane ustawienia wymienia `apps/web/src/server/required-settings.ts`. Gdy na serwerze któregoś brakuje, `/api/health` zwraca błąd, a jego nazwa jest w logach. Nowe wymagane ustawienie dopisz tam i do `container.json`.
- Na serwery testowe kod wchodzi tylko z gałęzi `preview` (ADR-0097): przy pull requeście wydania albo po `gh workflow run deploy-preview.yml`. Kroki opisuje [README organizacji](https://github.com/Monorise-Team/.github#wdrożenia-na-serwery-testowe).

## Test na żywo

1. Uruchom lokalnie MonoriseCore (baza danych, serwer logowania i Core API) oraz pocztę testową Mailpit (`http://localhost:8125`).
2. W MonorisePortal uruchom `pnpm dev` i otwórz `http://portal.localhost:3400`.
3. Zaloguj się kontem właściciela firmy testowej (np. w domenie `.test`).
4. Na ekranie **Pracownicy** zaproś nową osobę (np. `anna@acme.test`), wybierając od razu jej dział, opcjonalny wymiar pracy, aplikacje i role. Możesz też później zmienić dostęp do aplikacji w wierszu pracownika lub na ekranie **Aplikacje** jeszcze przed aktywacją konta.
5. Otwórz wiadomość w Mailpit (`http://localhost:8125`) i aktywuj konto z linku zaproszenia.
6. Zaloguj się zaproszonym kontem do TimoTime i sprawdź, czy widzi właściwy zakres uprawnień.
