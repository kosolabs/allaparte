/** Space between staff lines, in screen pixels: the engine's `spatium`. */
export const STAFF_SIZE = { min: 4, max: 14, step: 0.5, default: 7 };

export type ViewMode = "pages" | "scroll";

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
  return localStorage.getItem(MODE_KEY) === "scroll" ? "scroll" : "pages";
}

export function saveViewMode(mode: ViewMode) {
  localStorage.setItem(MODE_KEY, mode);
}
