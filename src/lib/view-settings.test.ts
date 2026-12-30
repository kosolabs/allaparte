import { expect, test } from "vitest";
import {
  boundViewSettings,
  changeViewSetting,
  DEFAULT_VIEW_SETTINGS,
  isSideBySide,
  keepForPiece,
  readViewOverrides,
  resolveViewSettings,
  type ViewLevels,
} from "./view-settings.js";

test("saved settings come back", () => {
  const settings = {
    mode: "halves",
    split: "beside",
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

test("a piece's own setting wins over the one for every piece, which wins over the default", () => {
  const settings = resolveViewSettings({
    device: { staffSize: 10, mode: "scroll" },
    piece: { staffSize: 8 },
  });
  expect(settings).toEqual({
    ...DEFAULT_VIEW_SETTINGS,
    staffSize: 8,
    mode: "scroll",
  });
});

test("a change is kept for the piece if the setting is, otherwise for every piece", () => {
  let levels: ViewLevels = { device: {}, piece: { staffSize: 8 } };
  levels = changeViewSetting(levels, "staffSize", 9);
  levels = changeViewSetting(levels, "noteSpacing", 1.5);
  expect(levels).toEqual({
    device: { noteSpacing: 1.5 },
    piece: { staffSize: 9 },
  });
});

test("a setting for every piece changed back to the default isn't kept", () => {
  const levels = changeViewSetting(
    { device: { fillPages: false }, piece: {} },
    "fillPages",
    true,
  );
  expect(levels.device).toEqual({});
});

test("a setting kept for the piece starts from its value, and can go back to the one for every piece", () => {
  let levels: ViewLevels = { device: { staffSize: 10 }, piece: {} };
  levels = keepForPiece(levels, "staffSize", true);
  expect(levels.piece).toEqual({ staffSize: 10 });
  levels = changeViewSetting(levels, "staffSize", 8);
  expect(levels.device).toEqual({ staffSize: 10 });

  levels = keepForPiece(levels, "staffSize", false);
  expect(levels.piece).toEqual({});
  expect(resolveViewSettings(levels).staffSize).toBe(10);
});

test("half pages are arranged to suit the screen until the musician chooses", () => {
  const halves = { ...DEFAULT_VIEW_SETTINGS, mode: "halves" } as const;
  const wide = { width: 1440, height: 900 };
  const tall = { width: 820, height: 1180 };
  expect(isSideBySide(halves, wide)).toBe(true);
  expect(isSideBySide(halves, tall)).toBe(false);
  expect(isSideBySide({ ...halves, split: "stacked" }, wide)).toBe(false);
  expect(isSideBySide({ ...halves, split: "beside" }, tall)).toBe(true);
});

test("bound settings read their levels and pass on assignments", () => {
  let levels: ViewLevels = { device: {}, piece: {} };
  const settings = boundViewSettings(
    () => levels,
    (key, value) => (levels = changeViewSetting(levels, key, value)),
  );
  settings.staffSize = 10;
  expect(levels.device).toEqual({ staffSize: 10 });
  levels = { device: {}, piece: { mode: "scroll" } };
  expect(settings.mode).toBe("scroll");
  expect(settings.staffSize).toBe(DEFAULT_VIEW_SETTINGS.staffSize);
});
