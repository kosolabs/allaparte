import { MediaQuery } from "svelte/reactivity";
import type { Brush } from "./ink.svelte.js";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

// app.html reads it too, to set the theme before the app loads.
const THEME_KEY = "allaparte.theme";

/** The colors a score and its ink are drawn in. */
export interface Palette {
  page: string;
  /** Replaces the engine's default black; music the arranger colored keeps its color. */
  music: string;
  brushes: Record<Brush, string>;
  /** Telling other musicians' ink apart when everyone's is shown. */
  members: string[];
}

const LIGHT: Palette = {
  page: "#ffffff",
  music: "#000000",
  brushes: { red: "#dc2626", pencil: "#334155", white: "#ffffff" },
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
  brushes: { red: "#f87171", pencil: "#cbd5e1", white: "#121212" },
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

/** This device's choice of light or dark, which every page follows. */
class Appearance {
  #theme = $state<Theme>(
    THEMES.find((theme) => theme === localStorage.getItem(THEME_KEY)) ??
      "light",
  );
  #systemDark = new MediaQuery("prefers-color-scheme: dark");

  get theme(): Theme {
    return this.#theme;
  }

  set theme(theme: Theme) {
    this.#theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }

  get dark(): boolean {
    return (
      this.#theme === "dark" ||
      (this.#theme === "system" && this.#systemDark.current)
    );
  }
}

export const appearance = new Appearance();
