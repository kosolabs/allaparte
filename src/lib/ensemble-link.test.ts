import { expect, test } from "vitest";
import { ensembleOfLink } from "./ensemble-link.js";

test("a shared link opens its ensemble", () => {
  expect(ensembleOfLink(" https://app.allaparte.com/e/abcdefghjkmnpq23 ")).toBe(
    "abcdefghjkmnpq23",
  );
});

test("a link to a piece in an ensemble opens the ensemble", () => {
  expect(
    ensembleOfLink(
      "https://app.allaparte.com/e/abcdefghjkmnpq23/rstuvwxyz2345678",
    ),
  ).toBe("abcdefghjkmnpq23");
});

test("other text opens no ensemble", () => {
  expect(ensembleOfLink("Test band")).toBeUndefined();
  expect(ensembleOfLink("https://app.allaparte.com/settings")).toBeUndefined();
});
