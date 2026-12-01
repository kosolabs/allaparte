export interface Range {
  min: number;
  max: number;
  step: number;
  default: number;
}

/** Space between staff lines, in screen pixels: the engine's `spatium`. */
export const STAFF_SIZE: Range = { min: 4, max: 14, step: 0.5, default: 7 };
/** A scale factor on the engine's default spacing. */
export const SPACING: Range = { min: 0.5, max: 2, step: 0.05, default: 1 };

const VIEW_MODES = ["pages", "halves", "scroll"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

export interface ViewSettings {
  mode: ViewMode;
  staffSize: number;
  noteSpacing: number;
  staffSpacing: number;
  /** Spread systems apart so the music reaches the bottom of each page. */
  fillPages: boolean;
}

const KEYS: Record<keyof ViewSettings, string> = {
  mode: "allaparte.viewMode",
  staffSize: "allaparte.staffSize",
  noteSpacing: "allaparte.noteSpacing",
  staffSpacing: "allaparte.staffSpacing",
  fillPages: "allaparte.fillPages",
};

export function loadViewSettings(): ViewSettings {
  return {
    mode: VIEW_MODES.find((mode) => mode === saved("mode")) ?? "pages",
    staffSize: savedNumber("staffSize", STAFF_SIZE),
    noteSpacing: savedNumber("noteSpacing", SPACING),
    staffSpacing: savedNumber("staffSpacing", SPACING),
    fillPages: saved("fillPages") !== "false",
  };
}

function savedNumber(name: keyof ViewSettings, range: Range): number {
  const value = Number(saved(name));
  return value >= range.min && value <= range.max ? value : range.default;
}

function saved(name: keyof ViewSettings) {
  return localStorage.getItem(KEYS[name]);
}

export function saveViewSettings(settings: ViewSettings) {
  for (const name of Object.keys(KEYS) as (keyof ViewSettings)[]) {
    localStorage.setItem(KEYS[name], String(settings[name]));
  }
}
