import { expect, test } from "vitest";
import {
  minorChoice,
  readChordSymbolStyle,
  withMinorChoice,
  type MinorChoice,
} from "./chord-symbol-style.js";

test("a lowercase minor root has no suffix, and an uppercase one always has", () => {
  const style = readChordSymbolStyle(undefined);
  expect(withMinorChoice(style, "lowercase")).toMatchObject({
    rootCase: "lowercaseMinor",
    minor: "none",
  });
  expect(
    withMinorChoice(withMinorChoice(style, "lowercase"), "minus"),
  ).toMatchObject({ rootCase: "uppercase", minor: "minus" });
});

test("each minor choice reads back as itself", () => {
  const style = readChordSymbolStyle(undefined);
  for (const choice of ["m", "min", "minus", "lowercase"] as MinorChoice[]) {
    expect(minorChoice(withMinorChoice(style, choice))).toBe(choice);
  }
});
