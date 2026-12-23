import type {
  DisplayList,
  Engine,
  LayoutOptions,
  LayoutWorker,
  Rect,
} from "#viritura/engine";
import { scoreEngine } from "./engine.js";
import type { Json } from "./json.js";
import { latestOnly } from "./latest-only.js";
import { pagesShown } from "./page-turns.js";
import { layoutSpacing, type ViewSettings } from "./view-settings.js";

// Scroll mode lays the piece out on one page too tall to fill, so the
// engine neither breaks it nor spreads systems apart.
const SCROLL_PAGE_HEIGHT = 1_000_000;

/** A part of a page to draw. */
export interface Region {
  page: number;
  region: Rect;
}

interface Screen {
  /** The score as the reader sees it. */
  mnx: Json;
  settings: ViewSettings;
  width: number;
  height: number;
  /** Pixels at the top of each page that the status bar covers. */
  statusBarHeight: number;
}

type LayoutRequest = {
  mnx: Json;
  options: LayoutOptions & { spatium: number };
};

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
  readonly #screen: () => Screen;
  #worker = $state.raw<LayoutWorker>();

  // A slider fires faster than the engine lays out, so layouts that would
  // only be replaced are skipped.
  readonly #request = $derived.by(() => {
    const worker = this.#worker;
    if (!worker) return;
    return latestOnly(async ({ mnx, options }: LayoutRequest) => {
      try {
        this.layout = await worker.layout(mnx, options);
        this.spatium = options.spatium;
        this.error = undefined;
      } catch (cause) {
        this.error = String(cause);
      }
    });
  });

  constructor(screen: () => Screen) {
    this.#screen = screen;
    $effect(() => this.#loadEngine());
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
    const { mode } = this.#screen().settings;
    if (mode === "scroll") return this.#strips(engine, layout);
    return pagesShown(mode, turn, this.pages.length).map((page) => {
      const { width, height } = this.pages[page];
      return { page, region: { x: 0, y: 0, width, height } };
    });
  }

  #loadEngine() {
    let current: LayoutWorker | undefined;
    let closed = false;
    scoreEngine().then(
      (loaded) => {
        if (closed) return;
        this.engine = loaded;
        this.#worker = current = loaded.createLayoutWorker();
      },
      (cause) => (this.error = String(cause)),
    );
    return () => {
      closed = true;
      current?.dispose();
    };
  }

  #lay() {
    const { mnx, settings, width, height, statusBarHeight } = this.#screen();
    if (!this.#request || !width || !height) return;
    this.#request({
      mnx,
      options: {
        pageWidth: width,
        pageSetup: {
          height: pageHeight(settings, height),
          margins: margins(settings, statusBarHeight),
        },
        ...layoutSpacing(settings),
        spatium: settings.staffSize,
      },
    });
  }

  // Strips a screen tall, because Safari limits the size of one canvas.
  #strips(engine: Engine, layout: DisplayList): Region[] {
    const { settings, height, statusBarHeight } = this.#screen();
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

function pageHeight({ mode }: ViewSettings, screenHeight: number) {
  if (mode === "pages") return screenHeight;
  if (mode === "halves") return Math.floor(screenHeight / 2);
  return SCROLL_PAGE_HEIGHT;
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
