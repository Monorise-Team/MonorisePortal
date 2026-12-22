import { describe, expect, it } from "vitest";
import {
  formatBytes,
  formatMeasuredAt,
  formatUsagePercent,
  storageNotice,
  usagePercent,
} from "../src/lib/storage-usage";

const GB = 1024 ** 3;

describe("miejsce na pliki firmy (K-22, ADR-0121)", () => {
  it("pokazuje rozmiary po polsku, z tą samą jednostką co limit w Core", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1536)).toBe("2 KB");
    expect(formatBytes(4.25 * 1024 ** 2)).toBe("4,3 MB");
    expect(formatBytes(8.2 * GB)).toBe("8,2 GB");
    expect(formatBytes(10 * GB)).toBe("10 GB");
  });

  it("liczy procent w dół i nie pokazuje 0% przy małym zużyciu", () => {
    expect(usagePercent(9.99 * GB, 10 * GB)).toBe(99);
    expect(formatUsagePercent(1024, 10 * GB)).toBe("poniżej 1%");
    expect(formatUsagePercent(0, 10 * GB)).toBe("0%");
    expect(formatUsagePercent(11 * GB, 10 * GB)).toBe("110%");
  });

  it("podpowiada dopiero przy 80% i 100%", () => {
    expect(storageNotice({ state: "OK", used: GB, limit: 10 * GB })).toBeNull();
    expect(storageNotice({ state: "WARNING", used: 8.2 * GB, limit: 10 * GB })).toMatchObject({
      tone: "warning",
      title: "Zostało 1,8 GB",
    });
    expect(storageNotice({ state: "EXCEEDED", used: 10 * GB, limit: 10 * GB })).toMatchObject({ tone: "danger" });
  });

  it("pokazuje datę raportu w polskiej strefie czasowej", () => {
    expect(formatMeasuredAt("2026-12-22T19:15:00.000Z")).toBe("22 grudnia 20:15");
  });
});
