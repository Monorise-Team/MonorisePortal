import type { DataRequestProduct, Employee } from "@monorise-team/sdk";
import { describe, expect, it } from "vitest";
import { dataRemovalOption, productRemovalText } from "../src/lib/data-removal";

const jan: Employee = {
  id: "01936f4e-9b2c-7d4e-8f5a-000000000001",
  accountId: "01936f4e-8a1b-7c3d-9e2f-000000000001",
  accountStatus: "DEACTIVATED",
  firstName: "Jan",
  lastName: "Kowalski",
  workEmail: null,
  jobTitle: null,
  status: "ACTIVE",
  workSchedule: null,
};
const anna = { accountId: "01936f4e-8a1b-7c3d-9e2f-000000000099", employeeId: "01936f4e-9b2c-7d4e-8f5a-000000000099" };

describe("usunięcie danych osoby", () => {
  it("jest dostępne dopiero bez działającego konta, nie dla siebie i tylko raz", () => {
    expect(dataRemovalOption(jan, anna, false)).toBe("available");
    expect(dataRemovalOption({ ...jan, accountId: null, accountStatus: null }, anna, false)).toBe("available");
    expect(dataRemovalOption({ ...jan, accountStatus: "ACTIVE" }, anna, false)).toBeNull();
    expect(dataRemovalOption({ ...jan, id: anna.employeeId }, anna, false)).toBeNull();
    expect(dataRemovalOption({ ...jan, status: "ANONYMIZED" }, anna, false)).toBeNull();
  });

  it("w firmie z HiraHR czeka na koniec umowy", () => {
    expect(dataRemovalOption(jan, anna, true)).toBe("still-employed");
    expect(dataRemovalOption({ ...jan, status: "FORMER" }, anna, true)).toBe("available");
  });

  it("mówi, co zrobiła każda aplikacja", () => {
    const item = (overrides: Partial<DataRequestProduct>): DataRequestProduct => ({
      product: "kivotasks",
      name: "KivoTasks",
      status: "COMPLETED",
      completedAt: "2026-12-22T10:00:00.000Z",
      retention: null,
      ...overrides,
    });
    expect(productRemovalText(item({ status: "PENDING", completedAt: null }))).toBe("KivoTasks: usuwanie w toku.");
    expect(productRemovalText(item({}))).toBe("KivoTasks: dane usunięte.");
    expect(
      productRemovalText(
        item({ product: "hirahr", name: "HiraHR", retention: { reason: "EMPLOYEE_FILES", until: "2036-12-31" } }),
      ),
    ).toBe("HiraHR przechowuje akta pracownicze do 31 grudnia 2036, bo wymaga tego prawo.");
  });
});
