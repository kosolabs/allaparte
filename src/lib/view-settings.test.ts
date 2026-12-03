import { beforeEach, expect, test, vi } from "vitest";
import {
  loadViewSettings,
  saveViewSettings,
  SPACING,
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
  const settings = {
    mode: "halves",
    staffSize: 9.5,
    noteSpacing: 1.25,
    staffSpacing: 0.8,
    fillPages: false,
  } as const;
  saveViewSettings(settings);
  expect(loadViewSettings()).toEqual(settings);
});

test("the defaults are used when nothing usable was saved", () => {
  const defaults = {
    mode: "pages",
    staffSize: STAFF_SIZE.default,
    noteSpacing: SPACING.default,
    staffSpacing: SPACING.default,
    fillPages: true,
  };
  expect(loadViewSettings()).toEqual(defaults);
  localStorage.setItem("allaparte.viewMode", "sideways");
  localStorage.setItem("allaparte.staffSize", "huge");
  localStorage.setItem("allaparte.noteSpacing", "0");
  localStorage.setItem("allaparte.staffSpacing", "100");
  expect(loadViewSettings()).toEqual(defaults);
});
