import "server-only";
import { AuthError } from "@monorise-team/auth";
import { CoreApiError, CoreApiUnavailableError, type CoreClient } from "@monorise-team/sdk";
import { ERROR_MESSAGES, formatCoreErrorDetail, messageFor, type FormActionResponse } from "@/lib/messages";
import { getAuth } from "./auth";
import { config } from "./config";
import { coreFor } from "./core";

export interface FormContext {
  core: CoreClient;
  form: FormData;
}

/**
 * Wynik akcji: klucz komunikatu (`OK_MESSAGES`) i opcjonalnie inna strona powrotu albo pełny adres poza Portalem
 * wydany przez Core (np. krótko ważny adres pliku), do którego przechodzimy bez żadnych zmian.
 */
export type FormResult = { ok: string; to?: string } | { external: string };

/** Ciasteczko z powodem odmowy podanym przez Core; strona pokazuje go razem z `?error=` (30 s). */
export const ERROR_DETAIL_COOKIE = "portal-error-detail";

const relativeLocation = (path: string, params: Record<string, string>) => {
  const url = new URL(path, config.appUrl);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
};

const wantsJson = (request: Request) => {
  const accept = request.headers.get("accept");
  if (!accept) return false;
  return accept.split(",").some((part) => part.split(";")[0]?.trim().toLowerCase() === "application/json");
};

const jsonResponse = (body: FormActionResponse, status: number) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const back = (path: string, params: Record<string, string>, detail?: string) => {
  const url = new URL(path, config.appUrl);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const headers = new Headers({ Location: url.toString(), "Cache-Control": "no-store" });
  // Zawsze nadpisujemy powód: nowy z Core albo pusty, żeby nie został stary z poprzedniej akcji
  const secure = url.protocol === "https:" ? "; Secure" : "";
  const value = detail ? encodeURIComponent(detail.slice(0, 300)) : "";
  headers.append(
    "Set-Cookie",
    `${ERROR_DETAIL_COOKIE}=${value}; Path=/; Max-Age=${detail ? 30 : 0}; HttpOnly; SameSite=Lax${secure}`,
  );
  return new Response(null, { status: 303, headers });
};

const leave = (url: string) =>
  new Response(null, {
    status: 303,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });

/** Brak albo błędne pole formularza (bez pytania Core): powrót z `?error=VALIDATION_FAILED`. */
export class InvalidForm extends Error {
  readonly detail: string | undefined;

  constructor(field: string, detail?: string) {
    super(`Pole ${field} jest wymagane albo ma błędną wartość`);
    this.name = "InvalidForm";
    this.detail = detail;
  }
}

/** Wymagany tekst z pola formularza. */
export const required = (form: FormData, name: string): string => {
  const value = field(form, name);
  if (!value) throw new InvalidForm(name);
  return value;
};

/** Tekst z pola formularza (przycięty) albo `undefined`, gdy pusty. */
export const field = (form: FormData, name: string): string | undefined => {
  const value = form.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
};

/**
 * Formularz HTML wysłany metodą POST z Portalu: logowanie i CSRF sprawdza `withAuth`, zmianę robi Core
 * (on sprawdza uprawnienia), a odpowiedź wraca na stronę z `?ok=` albo `?error=` (303, bez JavaScriptu).
 * Gdy żądanie ma `Accept: application/json`, zwraca odpowiedź JSON bez ciasteczka błędu.
 * Odświeżone ciasteczko sesji trafia do odpowiedzi także przy błędzie.
 */
export function formAction(path: string, action: (context: FormContext) => Promise<FormResult>) {
  return (request: Request) => {
    const json = wantsJson(request);
    return getAuth().withAuth(
      request,
      async (auth) => {
        if (auth.via !== "session") throw new AuthError("UNAUTHENTICATED", "Formularz wymaga sesji Portalu");
        try {
          const result = await action({ core: coreFor(auth.session), form: await request.formData() });
          if ("external" in result) {
            return json ? jsonResponse({ ok: true, location: result.external }, 200) : leave(result.external);
          }
          if (json) {
            return jsonResponse({ ok: true, location: relativeLocation(result.to ?? path, { ok: result.ok }) }, 200);
          }
          return back(result.to ?? path, { ok: result.ok });
        } catch (error) {
          if (error instanceof InvalidForm) {
            if (json) {
              return jsonResponse(
                {
                  ok: false,
                  error: "VALIDATION_FAILED",
                  message: error.detail ?? messageFor(ERROR_MESSAGES, "VALIDATION_FAILED")!,
                },
                422,
              );
            }
            return back(path, { error: "VALIDATION_FAILED" }, error.detail);
          }
          if (error instanceof CoreApiError) {
            if (error.code === "UNAUTHENTICATED") {
              if (json) {
                return jsonResponse(
                  {
                    ok: false,
                    error: "UNAUTHENTICATED",
                    message: "Sesja wygasła. Zaloguj się ponownie.",
                    location: relativeLocation("/api/auth/sign-in", { returnTo: path }),
                  },
                  401,
                );
              }
              return back("/api/auth/sign-in", { returnTo: path });
            }
            const detail = formatCoreErrorDetail(error);
            if (json) {
              const status = error.status >= 400 && error.status <= 599 ? error.status : 500;
              return jsonResponse(
                {
                  ok: false,
                  error: error.code,
                  message: detail ?? messageFor(ERROR_MESSAGES, error.code) ?? ERROR_MESSAGES.INTERNAL!,
                },
                status,
              );
            }
            // Powód z Core jest już zwykłym zdaniem po polsku (np. „…wyłącznie aktywnemu kontu”)
            return back(path, { error: error.code }, detail);
          }
          if (error instanceof CoreApiUnavailableError) {
            if (json) {
              return jsonResponse({ ok: false, error: "UNAVAILABLE", message: ERROR_MESSAGES.UNAVAILABLE! }, 503);
            }
            return back(path, { error: "UNAVAILABLE" });
          }
          throw error;
        }
      },
      {
        // Wygasła sesja przy wysyłaniu formularza: zalogowanie i powrót na stronę zamiast odpowiedzi JSON
        onError: (error) => {
          if (error instanceof AuthError && error.code === "UNAUTHENTICATED") {
            if (json) {
              return jsonResponse(
                {
                  ok: false,
                  error: "UNAUTHENTICATED",
                  message: "Sesja wygasła. Zaloguj się ponownie.",
                  location: relativeLocation("/api/auth/sign-in", { returnTo: path }),
                },
                401,
              );
            }
            return back("/api/auth/sign-in", { returnTo: path });
          }
          if (error instanceof AuthError) {
            if (json) {
              return jsonResponse(
                { ok: false, error: error.code, message: "Żądanie spoza Portalu." },
                error.statusCode,
              );
            }
            return new Response("Żądanie spoza Portalu", { status: error.statusCode });
          }
          if (json) {
            return jsonResponse({ ok: false, error: "UNAVAILABLE", message: ERROR_MESSAGES.UNAVAILABLE! }, 503);
          }
          return back(path, { error: "UNAVAILABLE" });
        },
      },
    );
  };
}
