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

/** The settings set at one level, which win over those of the levels above. */
export type ViewOverrides = Partial<ViewSettings>;

/**
 * A musician's settings for a piece: those set for the ensemble, and those
 * set for this piece alone.
 */
export interface ViewLevels {
  ensemble: ViewOverrides;
  piece: ViewOverrides;
}

/** Which settings the musician keeps for this piece alone. */
export interface PieceOnly {
  has(key: keyof ViewSettings): boolean;
  set(key: keyof ViewSettings, pieceOnly: boolean): void;
}

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
  mode: "pages",
  staffSize: STAFF_SIZE.default,
  noteSpacing: SPACING.default,
  staffSpacing: SPACING.default,
  fillPages: true,
  zoomLocked: false,
  everyonesInk: false,
  chordSymbols: readChordSymbolStyle(undefined),
};

const number = (range: Range) => (value: unknown) =>
  typeof value === "number" && value >= range.min && value <= range.max
    ? value
    : undefined;
const boolean = (value: unknown) =>
  typeof value === "boolean" ? value : undefined;

const READERS: {
  [K in keyof ViewSettings]: (value: unknown) => ViewSettings[K] | undefined;
} = {
  mode: (value) => VIEW_MODES.find((mode) => mode === value),
  staffSize: number(STAFF_SIZE),
  noteSpacing: number(SPACING),
  staffSpacing: number(SPACING),
  fillPages: boolean,
  zoomLocked: boolean,
  everyonesInk: boolean,
  chordSymbols: (value) =>
    typeof value === "object" && value !== null
      ? readChordSymbolStyle(value)
      : undefined,
};

/** One level's settings from storage, without any that are invalid. */
export function readViewOverrides(saved: unknown): ViewOverrides {
  const fields = (
    typeof saved === "object" && saved !== null ? saved : {}
  ) as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(READERS).flatMap(([key, read]) => {
      const value = read(fields[key]);
      return value === undefined ? [] : [[key, value]];
    }),
  );
}

export function resolveViewSettings({ ensemble, piece }: ViewLevels) {
  return { ...DEFAULT_VIEW_SETTINGS, ...ensemble, ...piece };
}

/**
 * Keeps a change for the piece alone if the setting is kept for it,
 * otherwise for the ensemble, which only keeps what differs from the default.
 */
export function changeViewSetting<K extends keyof ViewSettings>(
  levels: ViewLevels,
  key: K,
  value: ViewSettings[K],
): ViewLevels {
  if (key in levels.piece) {
    return { ...levels, piece: { ...levels.piece, [key]: value } };
  }
  const { [key]: _, ...ensemble } = levels.ensemble;
  const isDefault =
    JSON.stringify(value) === JSON.stringify(DEFAULT_VIEW_SETTINGS[key]);
  return {
    ...levels,
    ensemble: isDefault ? ensemble : { ...ensemble, [key]: value },
  };
}

/**
 * Keeps a setting for the piece alone, starting from its current value, or
 * returns it to the ensemble's.
 */
export function keepForPiece(
  levels: ViewLevels,
  key: keyof ViewSettings,
  pieceOnly: boolean,
): ViewLevels {
  const { [key]: _, ...piece } = levels.piece;
  if (!pieceOnly) return { ...levels, piece };
  const value = resolveViewSettings(levels)[key];
  return { ...levels, piece: { ...piece, [key]: value } };
}

/**
 * View settings that read their levels when used, and send each change to
 * `change`, for binding the settings menu's controls to.
 */
export function boundViewSettings(
  levels: () => ViewLevels,
  change: <K extends keyof ViewSettings>(
    key: K,
    value: ViewSettings[K],
  ) => void,
): ViewSettings {
  const settings = {} as ViewSettings;
  for (const key of Object.keys(DEFAULT_VIEW_SETTINGS)) {
    Object.defineProperty(settings, key, {
      get: () => resolveViewSettings(levels())[key as keyof ViewSettings],
      set: (value) => change(key as keyof ViewSettings, value),
      enumerable: true,
    });
  }
  return settings;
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
