import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { appEnvironment, appLinks } = await import("../src/server/app-links");

describe("adresy przełącznika aplikacji", () => {
  it("rozpoznaje środowisko lokalne i produkcyjne, a w podglądzie nie zgaduje", () => {
    expect(appEnvironment("http://portal.localhost:3400")).toBe("local");
    expect(appEnvironment("https://portal.monorise.studio")).toBe("production");
    expect(appEnvironment("https://monorise-portal-git-dev.vercel.app")).toBeNull();
  });

  it("prowadzi przez logowanie aplikacji z adresem bieżącego konta", () => {
    const links = appLinks({ products: ["timotime", "nieznana"], portal: true }, "anna@acme.test", "local");
    expect(Object.keys(links)).toEqual(["timotime"]);
    const url = new URL(links.timotime ?? "");
    expect(url.origin).toBe("http://timo-time.localhost:3300");
    expect(url.pathname).toBe("/api/auth/sign-in");
    expect(url.searchParams.get("returnTo")).toBe("/");
    expect(url.searchParams.get("login_hint")).toBe("anna@acme.test");
  });

  it("bez znanego środowiska nie podaje żadnego adresu", () => {
    expect(appLinks({ products: ["timotime"], portal: true }, "anna@acme.test", null)).toEqual({});
  });
});
