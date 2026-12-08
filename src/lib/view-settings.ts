import type { LayoutOptions } from "#viritura/engine";
import {
  readChordSymbolStyle,
  type ChordSymbolStyle,
} from "./chord-symbol-style.js";

export interface Range {
  min: number;
  max: number;
  step: number;
  default: number;
}

/**
 * Space between staff lines, in screen pixels: the engine's `spatium`. Shown
 * as a percentage of the default, so it moves in steps of 5% of it.
 */
export const STAFF_SIZE: Range = { min: 4.2, max: 14, step: 0.35, default: 7 };
/** A scale factor on the engine's default spacing. */
export const SPACING: Range = { min: 0.5, max: 2, step: 0.05, default: 1 };

/** Viritura's `LayoutConfig::default()` spacing, in staff spaces. */
const ENGINE_SPACING = {
  quarterNote: 3.5,
  staffGap: 7,
  systemInkClearance: 1,
  intraStaffClearance: 2,
};

const VIEW_MODES = ["pages", "halves", "scroll"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export interface ViewSettings {
  mode: ViewMode;
  staffSize: number;
  noteSpacing: number;
  staffSpacing: number;
  /** Spread systems apart so the music reaches the bottom of each page. */
  fillPages: boolean;
  /** Keep the browser from zooming, which a resting palm can set off. */
  zoomLocked: boolean;
  /** Show every musician's ink, each in a color of their own. */
  everyonesInk: boolean;
  chordSymbols: ChordSymbolStyle;
}

/** View settings from storage, with defaults for anything missing or invalid. */
export function readViewSettings(saved: unknown): ViewSettings {
  const fields = (saved ?? {}) as Partial<Record<keyof ViewSettings, unknown>>;
  const number = (value: unknown, range: Range) =>
    typeof value === "number" && value >= range.min && value <= range.max
      ? value
      : range.default;
  return {
    mode: VIEW_MODES.find((mode) => mode === fields.mode) ?? "pages",
    staffSize: number(fields.staffSize, STAFF_SIZE),
    noteSpacing: number(fields.noteSpacing, SPACING),
    staffSpacing: number(fields.staffSpacing, SPACING),
    fillPages: fields.fillPages !== false,
    zoomLocked: fields.zoomLocked === true,
    everyonesInk: fields.everyonesInk === true,
    chordSymbols: readChordSymbolStyle(fields.chordSymbols),
  };
}

/**
 * The engine's spacing options for these settings. Looser staff spacing also
 * adds its extra white space to the clearance around ink, so it shows where
 * lyrics or chord symbols already hold staves further apart than the gap.
 */
export function layoutSpacing(
  settings: ViewSettings,
): Pick<LayoutOptions, "spacing" | "verticalJustifyThreshold"> {
  const { quarterNote, staffGap, systemInkClearance, intraStaffClearance } =
    ENGINE_SPACING;
  const gap = staffGap * settings.staffSpacing;
  const extra = Math.max(0, gap - staffGap);
  return {
    verticalJustifyThreshold: settings.fillPages ? undefined : 1,
    spacing: {
      quarterNote: quarterNote * settings.noteSpacing,
      staves: gap,
      systems: gap,
      systemInkClearance: systemInkClearance + extra,
      intraStaffClearance: intraStaffClearance + extra,
    },
  };
}
