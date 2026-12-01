/** Space between staff lines, in screen pixels: the engine's `spatium`. */
export const STAFF_SIZE = { min: 4, max: 14, step: 0.5, default: 7 };

const VIEW_MODES = ["pages", "halves", "scroll"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

const STAFF_SIZE_KEY = "allaparte.staffSize";
const MODE_KEY = "allaparte.viewMode";

export function loadStaffSize(): number {
  const saved = Number(localStorage.getItem(STAFF_SIZE_KEY));
  return saved >= STAFF_SIZE.min && saved <= STAFF_SIZE.max
    ? saved
    : STAFF_SIZE.default;
}

export function saveStaffSize(size: number) {
  localStorage.setItem(STAFF_SIZE_KEY, String(size));
}

export function loadViewMode(): ViewMode {
  const saved = localStorage.getItem(MODE_KEY);
  return VIEW_MODES.find((mode) => mode === saved) ?? "pages";
}

export function saveViewMode(mode: ViewMode) {
  localStorage.setItem(MODE_KEY, mode);
}
