import { expect, test } from "vitest";
import { matches } from "./search.js";

test("a search ignores case and accents", () => {
  expect(matches("sincopas", "Quejas de Síncopas")).toBe(true);
  expect(matches("ADIÓS", "Adiós Nonino")).toBe(true);
});

test("a search looks in every text given", () => {
  expect(matches("troilo", "Quejas de Síncopas", "Troilo")).toBe(true);
  expect(matches("troilo", "Africa", undefined)).toBe(false);
});

test("an empty search matches everything", () => {
  expect(matches("  ", "Africa")).toBe(true);
});
