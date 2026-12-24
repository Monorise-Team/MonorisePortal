import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { appLinks } = await import("../src/server/app-links");

describe("adresy przełącznika aplikacji", () => {
  it("środowisko bierze z adresu Portalu, także na serwerze testowym, a w podglądzie nie zgaduje", () => {
    const links = (appUrl: string) => {
      vi.stubEnv("PORTAL_APP_URL", appUrl);
      return appLinks({ products: ["timotime"], portal: true }, "anna@acme.test");
    };
    expect(links("http://portal.localhost:3400").timotime).toContain("http://timo-time.localhost:3300/");
    expect(links("https://portal.staging.monorise.studio").timotime).toContain(
      "https://timo-time.staging.monorise.studio/",
    );
    expect(links("https://monorise-portal-git-dev.vercel.app")).toEqual({});
    vi.unstubAllEnvs();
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
