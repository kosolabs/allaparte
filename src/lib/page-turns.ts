import type { ViewMode } from "./view-settings.js";

const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];

/** Which way a key, or the pedal that types it, turns the page, if it does. */
export function turnOfKey(key: string): 1 | -1 | undefined {
  if (FORWARD_KEYS.includes(key)) return 1;
  if (BACK_KEYS.includes(key)) return -1;
  return undefined;
}

/** The turn that brings the last page into view. */
export function lastTurn(mode: ViewMode, pageCount: number): number {
  return Math.max(0, pageCount - (mode === "halves" ? 2 : 1));
}

/**
 * Pages on screen after `turn` page turns, top to bottom. In half pages, the
 * top and bottom halves take turns moving on, so the half being read stays
 * put while the other shows what comes next.
 */
export function pagesShown(
  mode: ViewMode,
  turn: number,
  pageCount: number,
): number[] {
  if (mode !== "halves") return [turn];
  const top = turn + (turn % 2);
  const bottom = turn + 1 - (turn % 2);
  return [top, bottom].filter((page) => page < pageCount);
}
