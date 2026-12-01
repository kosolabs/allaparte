import { beforeEach, expect, test, vi } from "vitest";
import {
  loadStaffSize,
  loadViewMode,
  saveStaffSize,
  saveViewMode,
  STAFF_SIZE,
} from "./view-settings.js";

beforeEach(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
});

test("saved view settings come back", () => {
  saveStaffSize(9.5);
  saveViewMode("halves");
  expect(loadStaffSize()).toBe(9.5);
  expect(loadViewMode()).toBe("halves");
});

test("the defaults are used when nothing usable was saved", () => {
  expect(loadStaffSize()).toBe(STAFF_SIZE.default);
  expect(loadViewMode()).toBe("pages");
  localStorage.setItem("allaparte.staffSize", "huge");
  localStorage.setItem("allaparte.viewMode", "sideways");
  expect(loadStaffSize()).toBe(STAFF_SIZE.default);
  expect(loadViewMode()).toBe("pages");
});
