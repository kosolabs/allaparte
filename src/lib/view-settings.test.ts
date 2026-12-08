import { expect, test } from "vitest";
import { DEFAULT_CHORD_SYMBOL_STYLE } from "#viritura/core/model/score.ts";
import { readViewSettings, SPACING, STAFF_SIZE } from "./view-settings.js";

test("saved view settings come back", () => {
  const settings = {
    mode: "halves",
    staffSize: 9.5,
    noteSpacing: 1.25,
    staffSpacing: 0.8,
    fillPages: false,
    zoomLocked: true,
    everyonesInk: true,
    chordSymbols: {
      rootCase: "lowercaseMinor",
      majorSeventh: "maj",
      minor: "none",
      diminished: "dim",
      halfDiminished: "minorFlatFive",
      augmented: "aug",
      extensions: "baseline",
    },
  } as const;
  expect(readViewSettings(JSON.parse(JSON.stringify(settings)))).toEqual(
    settings,
  );
});

test("the defaults are used when nothing usable was saved", () => {
  const defaults = {
    mode: "pages",
    staffSize: STAFF_SIZE.default,
    noteSpacing: SPACING.default,
    staffSpacing: SPACING.default,
    fillPages: true,
    zoomLocked: false,
    everyonesInk: false,
    chordSymbols: DEFAULT_CHORD_SYMBOL_STYLE,
  };
  expect(readViewSettings(undefined)).toEqual(defaults);
  expect(
    readViewSettings({
      mode: "sideways",
      staffSize: "huge",
      noteSpacing: 0,
      staffSpacing: 100,
      chordSymbols: { minor: "minor", extensions: 7 },
    }),
  ).toEqual(defaults);
});
