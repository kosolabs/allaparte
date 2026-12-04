import { expect, test } from "vitest";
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
  };
  expect(readViewSettings(undefined)).toEqual(defaults);
  expect(
    readViewSettings({
      mode: "sideways",
      staffSize: "huge",
      noteSpacing: 0,
      staffSpacing: 100,
    }),
  ).toEqual(defaults);
});
