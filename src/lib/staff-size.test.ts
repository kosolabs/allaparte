import { beforeEach, expect, test, vi } from "vitest";
import { loadStaffSize, saveStaffSize, STAFF_SIZE } from "./staff-size.js";

beforeEach(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
});

test("a saved staff size comes back", () => {
  saveStaffSize(9.5);
  expect(loadStaffSize()).toBe(9.5);
});

test("the default is used when nothing usable was saved", () => {
  expect(loadStaffSize()).toBe(STAFF_SIZE.default);
  localStorage.setItem("allaparte.staffSize", "huge");
  expect(loadStaffSize()).toBe(STAFF_SIZE.default);
});
