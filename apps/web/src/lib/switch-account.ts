/**
 * Buduje adres przekierowania do wyboru konta w Core (`prompt=select_account`)
 * z zachowaniem bieżącej ścieżki i parametrów zapytania (bez `auth_error` oraz bez otwartych przekierowań).
 */
export function switchAccountHref(pathname: string, search = ""): string {
  const safePath = pathname.startsWith("/") && !pathname.startsWith("//") ? pathname : "/";
  let returnTo = safePath;
  if (safePath === pathname && search) {
    const params = new URLSearchParams(search);
    params.delete("auth_error");
    const query = params.toString();
    if (query) {
      returnTo = `${safePath}?${query}`;
    }
  }
  return `/api/auth/sign-in?prompt=select_account&returnTo=${encodeURIComponent(returnTo)}`;
}
