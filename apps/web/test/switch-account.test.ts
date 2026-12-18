import { describe, expect, it } from "vitest";
import { switchAccountHref } from "../src/lib/switch-account";

describe("przełączanie konta", () => {
  it("zachowuje bezpieczną ścieżkę i parametry zapytania w returnTo", () => {
    expect(switchAccountHref("/employees", "?tab=invitations&page=2")).toBe(
      "/api/auth/sign-in?prompt=select_account&returnTo=%2Femployees%3Ftab%3Dinvitations%26page%3D2",
    );
  });

  it("odrzuca ścieżkę zaczynającą się od // i wraca na stronę główną", () => {
    expect(switchAccountHref("//evil.test", "?next=/admin")).toBe(
      "/api/auth/sign-in?prompt=select_account&returnTo=%2F",
    );
  });

  it("usuwa parametr auth_error i zostawia pozostałe parametry", () => {
    expect(switchAccountHref("/roles", "?auth_error=access_denied&unit=1")).toBe(
      "/api/auth/sign-in?prompt=select_account&returnTo=%2Froles%3Funit%3D1",
    );
    expect(switchAccountHref("/roles", "?auth_error=access_denied")).toBe(
      "/api/auth/sign-in?prompt=select_account&returnTo=%2Froles",
    );
  });
});
