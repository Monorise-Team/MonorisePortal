import { describe, expect, it } from "vitest";
import { canDownload, exportNotice, nextExportAt, type DataExport } from "../src/lib/data-exports";

const file = { id: "01936f4e-1000-7000-8000-000000000009", name: "KivoTasks-1.zip", sizeBytes: 1024 };
const part = (name: string, completed: boolean): DataExport["parts"][number] => ({
  product: name === "Firma i pracownicy" ? null : name.toLowerCase(),
  name,
  completedAt: completed ? "2026-12-23T10:00:00.000Z" : null,
  files: completed ? [file] : [],
});
const item = (overrides: Partial<DataExport>): DataExport => ({
  id: "01936f4e-1000-7000-8000-000000000001",
  status: "PREPARING",
  createdAt: "2026-12-23T09:00:00.000Z",
  readyAt: null,
  expiresAt: null,
  parts: [part("Firma i pracownicy", true), part("KivoTasks", true)],
  ...overrides,
});

describe("eksport danych firmy (ADR-0120)", () => {
  it("podaje, od kiedy można zlecić następny eksport", () => {
    const day = 24 * 60 * 60 * 1000;
    const created = Date.parse("2026-12-23T09:00:00.000Z");
    expect(nextExportAt([], created)).toBeNull();
    expect(nextExportAt([item({})], created + day - 1)).toBe("2026-12-24T09:00:00.000Z");
    expect(nextExportAt([item({})], created + day)).toBeNull();
  });

  it("pozwala pobierać dopiero gotowy albo niekompletny eksport", () => {
    expect(
      (["PREPARING", "PARTIAL", "READY", "EXPIRED"] as const).filter((status) => canDownload(item({ status }))),
    ).toEqual(["PARTIAL", "READY"]);
  });

  it("mówi, do kiedy są pliki i czego brakuje", () => {
    const expiresAt = "2026-12-30T11:00:00.000Z";
    expect(exportNotice(item({}))?.title).toBe("Przygotowujemy eksport");
    expect(exportNotice(item({ status: "READY", expiresAt }))?.message).toBe(
      "Możesz pobrać pliki do 30 grudnia 2026 12:00. Potem zostaną usunięte.",
    );
    const parts = [part("KivoTasks", true), part("HiraHR", false), part("TimoTime", false)];
    expect(exportNotice(item({ status: "PARTIAL", expiresAt, parts }))?.message).toBe(
      "Brakuje: HiraHR i TimoTime. Pozostałe pliki możesz pobrać do 30 grudnia 2026 12:00. " +
        "Gdy reszta będzie gotowa, dostaniesz e-mail.",
    );
    expect(exportNotice(item({ status: "PARTIAL", expiresAt, parts: [part("HiraHR", false)] }))?.message).toBe(
      "Brakuje: HiraHR. Gdy reszta będzie gotowa, dostaniesz e-mail.",
    );
    expect(exportNotice(item({ status: "EXPIRED" }))).toBeNull();
  });
});
