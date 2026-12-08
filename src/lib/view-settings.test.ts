import { expect, test } from "vitest";
import {
  boundViewSettings,
  changeViewSetting,
  DEFAULT_VIEW_SETTINGS,
  keepForPiece,
  readViewOverrides,
  resolveViewSettings,
  type ViewLevels,
} from "./view-settings.js";

test("saved settings come back", () => {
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
  expect(readViewOverrides(JSON.parse(JSON.stringify(settings)))).toEqual(
    settings,
  );
});

test("settings that weren't saved or are invalid are left to the level above", () => {
  expect(readViewOverrides(undefined)).toEqual({});
  expect(
    readViewOverrides({
      mode: "sideways",
      staffSize: "huge",
      noteSpacing: 0,
      staffSpacing: 100,
      fillPages: "yes",
      chordSymbols: 7,
    }),
  ).toEqual({});
});

test("a piece's own setting wins over the ensemble's, which wins over the default", () => {
  const settings = resolveViewSettings({
    ensemble: { staffSize: 10, mode: "scroll" },
    piece: { staffSize: 8 },
  });
  expect(settings).toEqual({
    ...DEFAULT_VIEW_SETTINGS,
    staffSize: 8,
    mode: "scroll",
  });
});

test("a change is kept for the piece if the setting is, otherwise for the ensemble", () => {
  let levels: ViewLevels = { ensemble: {}, piece: { staffSize: 8 } };
  levels = changeViewSetting(levels, "staffSize", 9);
  levels = changeViewSetting(levels, "noteSpacing", 1.5);
  expect(levels).toEqual({
    ensemble: { noteSpacing: 1.5 },
    piece: { staffSize: 9 },
  });
});

test("the ensemble doesn't keep a setting changed back to the default", () => {
  const levels = changeViewSetting(
    { ensemble: { fillPages: false }, piece: {} },
    "fillPages",
    true,
  );
  expect(levels.ensemble).toEqual({});
});

test("a setting kept for the piece starts from its value, and can go back to the ensemble's", () => {
  let levels: ViewLevels = { ensemble: { staffSize: 10 }, piece: {} };
  levels = keepForPiece(levels, "staffSize", true);
  expect(levels.piece).toEqual({ staffSize: 10 });
  levels = changeViewSetting(levels, "staffSize", 8);
  expect(levels.ensemble).toEqual({ staffSize: 10 });

  levels = keepForPiece(levels, "staffSize", false);
  expect(levels.piece).toEqual({});
  expect(resolveViewSettings(levels).staffSize).toBe(10);
});

test("bound settings read their levels and pass on assignments", () => {
  let levels: ViewLevels = { ensemble: {}, piece: {} };
  const settings = boundViewSettings(
    () => levels,
    (key, value) => (levels = changeViewSetting(levels, key, value)),
  );
  settings.staffSize = 10;
  expect(levels.ensemble).toEqual({ staffSize: 10 });
  levels = { ensemble: {}, piece: { mode: "scroll" } };
  expect(settings.mode).toBe("scroll");
  expect(settings.staffSize).toBe(DEFAULT_VIEW_SETTINGS.staffSize);
});
