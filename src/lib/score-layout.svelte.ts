import type { DisplayList, Engine, Rect } from "#viritura/engine";
import { layouts, scoreEngine } from "./engine.js";
import type { Json } from "./json.js";
import { latestOnly } from "./latest-only.js";
import type { LayoutRequest } from "./layouts.js";
import { pagesShown } from "./page-turns.js";
import { showParts, type PartsShown } from "./parts-shown.js";
import { toReaderPresentation } from "./reader-presentation.js";
import {
  isSideBySide,
  layoutSpacing,
  type ViewSettings,
} from "./view-settings.js";

// Scroll mode lays the piece out on one page too tall to fill, so the
// engine neither breaks it nor spreads systems apart.
const SCROLL_PAGE_HEIGHT = 1_000_000;

/** A part of a page to draw. */
export interface Region {
  page: number;
  region: Rect;
}

/** A score, and how the musician sees it. */
interface Reading {
  mnx: Json;
  shownParts: PartsShown;
  settings: ViewSettings;
}

interface Screen {
  width: number;
  height: number;
  /** Pixels at the top of each page that the status bar covers. */
  statusBarHeight: number;
}

/** The screen a score was last laid out for. */
let lastScreen: Screen | undefined;

/** Lays a score out for the screen in use, so that opening it is quick. */
export async function prepareLayout(reading: Reading) {
  if (lastScreen) await layouts.lay(layoutRequest(reading, lastScreen));
}

/**
 * A score laid out by the engine to fill a screen, and laid out again when
 * the score, the settings or the screen's size change. It must be made while
 * a component is being set up.
 */
export class ScoreLayout {
  engine = $state.raw<Engine>();
  layout = $state.raw<DisplayList>();
  /** The staff size the layout was made at, which lags the setting. */
  spatium = $state(0);
  error = $state<string>();
  readonly #view: () => Reading & Screen;

  // A slider fires faster than the engine lays out, so layouts that would
  // only be replaced are skipped.
  readonly #request = latestOnly(async (request: LayoutRequest) => {
    try {
      this.layout = await layouts.lay(request);
      this.spatium = request.options.spatium;
      this.error = undefined;
    } catch (cause) {
      this.error = String(cause);
    }
  });

  constructor(view: () => Reading & Screen) {
    this.#view = view;
    scoreEngine().then(
      (engine) => (this.engine = engine),
      (cause) => (this.error = String(cause)),
    );
    $effect(() => this.#lay());
  }

  get pages() {
    return this.engine && this.layout
      ? this.engine.measure(this.layout).pages
      : [];
  }

  /**
   * What's on screen after `turn` page turns: whole pages, or in scroll
   * mode, the one long page in strips a screen tall.
   */
  regions(turn: number): Region[] {
    const { engine, layout } = this;
    if (!engine || !layout) return [];
    const { mode } = this.#view().settings;
    if (mode === "scroll") return this.#strips(engine, layout);
    return pagesShown(mode, turn, this.pages.length).map((page) => {
      const { width, height } = this.pages[page];
      return { page, region: { x: 0, y: 0, width, height } };
    });
  }

  #lay() {
    const { width, height, statusBarHeight, ...reading } = this.#view();
    if (!width || !height) return;
    lastScreen = { width, height, statusBarHeight };
    this.#request(layoutRequest(reading, lastScreen));
  }

  // Strips a screen tall, because Safari limits the size of one canvas.
  #strips(engine: Engine, layout: DisplayList): Region[] {
    const { settings, height, statusBarHeight } = this.#view();
    const { width } = this.pages[0];
    const systems = engine
      .systems(layout)
      .filter((system) => system.page === 0);
    const bottoms = systems.map((system) => system.y + system.height);
    // System heights stop at the staves, so leave room below the last one for
    // what hangs beneath it, as much as the engine leaves between systems.
    const gaps = systems.slice(1).map((system, i) => system.y - bottoms[i]);
    const bottom = Math.ceil(
      bottoms.at(-1)! +
        Math.max(margins(settings, statusBarHeight).bottom, ...gaps),
    );
    const strips = [];
    for (let y = 0; y < bottom; y += height) {
      const region = { x: 0, y, width, height: Math.min(height, bottom - y) };
      strips.push({ page: 0, region });
    }
    return strips;
  }
}

function layoutRequest(
  { mnx, shownParts, settings }: Reading,
  screen: Screen,
): LayoutRequest {
  const { width, height } = pageSize(settings, screen);
  return {
    mnx: showParts(
      toReaderPresentation(mnx, settings.chordSymbols),
      shownParts,
    ),
    options: {
      pageWidth: width,
      pageSetup: {
        height,
        margins: margins(settings, screen.statusBarHeight),
      },
      ...layoutSpacing(settings),
      spatium: settings.staffSize,
    },
  };
}

function pageSize(settings: ViewSettings, screen: Screen) {
  const { width, height } = screen;
  if (settings.mode === "pages") return { width, height };
  if (settings.mode === "scroll") return { width, height: SCROLL_PAGE_HEIGHT };
  return isSideBySide(settings, screen)
    ? { width: Math.floor(width / 2), height }
    : { width, height: Math.floor(height / 2) };
}

// The engine puts the page number inside the top margin.
function margins({ staffSize }: ViewSettings, statusBarHeight: number) {
  return {
    top: Math.max(4 * staffSize, statusBarHeight + 2 * staffSize),
    right: 2 * staffSize,
    bottom: 2 * staffSize,
    left: 2 * staffSize,
  };
}
