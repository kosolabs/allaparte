import type { ViewMode } from "./view-settings.js";

const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];

/** Whether a key is for a field or an open dialog rather than the page. */
export function isKeyTaken({ target }: KeyboardEvent): boolean {
  return (
    target instanceof Element &&
    target.closest("input, [contenteditable], :modal") !== null
  );
}

/** Which way a key, or the pedal that types it, turns the page, if it does. */
export function turnOfKey(key: string): 1 | -1 | undefined {
  if (FORWARD_KEYS.includes(key)) return 1;
  if (BACK_KEYS.includes(key)) return -1;
  return undefined;
}

/**
 * The turn that ends the piece. In half pages, it fills the screen with the
 * last two, even if the second one is blank.
 */
export function lastTurn(mode: ViewMode, pageCount: number): number {
  const last =
    mode === "halves" ? 2 * (Math.ceil(pageCount / 2) - 1) : pageCount - 1;
  return Math.max(0, last);
}

/** Whether the first half has moved on and the second half hasn't yet. */
export function isHalfTurned(mode: ViewMode, turn: number): boolean {
  return mode === "halves" && turn % 2 === 1;
}

/**
 * Pages on screen after `turn` page turns, first half then second. The halves
 * take turns moving on, so the one being read stays put while the other shows
 * what comes next.
 */
export function pagesShown(
  mode: ViewMode,
  turn: number,
  pageCount: number,
): number[] {
  if (mode !== "halves") return [turn];
  const first = turn + (turn % 2);
  const second = turn + 1 - (turn % 2);
  return [first, second].filter((page) => page < pageCount);
}
