import { MediaQuery } from "svelte/reactivity";
import { Appearance } from "./appearance.svelte.js";

/** The colors a score and its ink are drawn in. */
export interface Palette {
  page: string;
  /** Replaces the engine's default black; music the arranger colored keeps its color. */
  music: string;
  ink: string;
  /** Telling other musicians' ink apart when everyone's is shown. */
  members: string[];
}

const LIGHT: Palette = {
  page: "#ffffff",
  music: "#000000",
  ink: "#dc2626",
  members: [
    "#2563eb",
    "#16a34a",
    "#9333ea",
    "#ea580c",
    "#0891b2",
    "#db2777",
    "#a16207",
  ],
};

// Off-white on near-black: pure white lines glow on a dark page.
const DARK: Palette = {
  page: "#121212",
  music: "#e6e6e6",
  ink: "#f87171",
  members: [
    "#60a5fa",
    "#4ade80",
    "#c084fc",
    "#fb923c",
    "#22d3ee",
    "#f472b6",
    "#facc15",
  ],
};

export function palette(dark: boolean): Palette {
  return dark ? DARK : LIGHT;
}

export const appearance = new Appearance(
  localStorage,
  new MediaQuery("prefers-color-scheme: dark"),
);
