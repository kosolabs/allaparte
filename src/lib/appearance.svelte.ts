export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

// app.html reads it too, to set the theme before the app loads.
const THEME_KEY = "allaparte.theme";

/**
 * This device's choice of light or dark, which every page follows. Following
 * the system can be held, so an automatic switch at sunset doesn't invert the
 * music mid-performance.
 */
export class Appearance {
  readonly #storage: Storage;
  readonly #systemDark: { readonly current: boolean };
  #theme = $state<Theme>("system");
  #holds = $state(0);
  #heldDark = $state(false);

  constructor(storage: Storage, systemDark: { readonly current: boolean }) {
    this.#storage = storage;
    this.#systemDark = systemDark;
    this.#theme =
      THEMES.find((theme) => theme === storage.getItem(THEME_KEY)) ?? "system";
  }

  get theme(): Theme {
    return this.#theme;
  }

  set theme(theme: Theme) {
    this.#theme = theme;
    this.#heldDark = this.#systemDark.current;
    this.#storage.setItem(THEME_KEY, theme);
  }

  get dark(): boolean {
    if (this.#theme !== "system") return this.#theme === "dark";
    return this.#holds > 0 ? this.#heldDark : this.#systemDark.current;
  }

  /** Keeps light or dark as it is until the returned release is called. */
  hold(): () => void {
    if (this.#holds === 0) this.#heldDark = this.#systemDark.current;
    this.#holds++;
    return () => this.#holds--;
  }
}
