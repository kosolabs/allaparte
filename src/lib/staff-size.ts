/** Space between staff lines, in screen pixels: the engine's `spatium`. */
export const STAFF_SIZE = { min: 4, max: 14, step: 0.5, default: 7 };

const KEY = "allaparte.staffSize";

export function loadStaffSize(): number {
  const saved = Number(localStorage.getItem(KEY));
  return saved >= STAFF_SIZE.min && saved <= STAFF_SIZE.max
    ? saved
    : STAFF_SIZE.default;
}

export function saveStaffSize(size: number) {
  localStorage.setItem(KEY, String(size));
}
