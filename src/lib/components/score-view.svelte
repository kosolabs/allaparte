<script lang="ts">
  import type { Account } from "#lib/account.js";
  import { scoreEngine } from "#lib/engine.js";
  import { partsOf, showParts, type PartsShown } from "#lib/parts-shown.js";
  import { lastTurn, pagesShown } from "#lib/page-turns.js";
  import { toReaderPresentation } from "#lib/reader-presentation.js";
  import {
    layoutSpacing,
    type PieceOnly,
    type ViewSettings,
  } from "#lib/view-settings.js";
  import type { Json } from "#lib/json.js";
  import { latestOnly } from "#lib/latest-only.js";
  import type { Ink, MemberInk } from "#lib/ink.svelte.js";
  import { inkPlacement } from "#lib/ink-placement.js";
  import { appearance, palette } from "#lib/theme.svelte.js";
  import type {
    DisplayList,
    Engine,
    LayoutOptions,
    LayoutWorker,
  } from "#viritura/engine";
  import { Alert, CircularProgress, TopAppBar } from "kosui";
  import type { Snippet } from "svelte";
  import AccountMenu from "./account-menu.svelte";
  import InkLayer from "./ink-layer.svelte";
  import InkPalette from "./ink-palette.svelte";
  import PartsMenu from "./parts-menu.svelte";
  import ScoreRegion from "./score-region.svelte";
  import ViewSettingsMenu from "./view-settings.svelte";

  interface Props {
    mnx: Json;
    /** Bars that revisions removed, and the bars their ink moved to. */
    removedBars: ReadonlyMap<string, string>;
    title: string;
    /** Whoever is signed in, for the account menu. */
    account: Account | undefined;
    settings: ViewSettings;
    /** Opened outside an ensemble, nothing is kept, so there are no levels. */
    pieceOnly?: PieceOnly;
    shownParts: PartsShown;
    /** Every part, in the order the musician listed them. */
    partsOrder: readonly string[];
    ink: Ink;
    /** Other musicians' ink, when shown. */
    othersInk: MemberInk[];
    /** Called on turning past the last page, to go on to what follows. */
    onpastend?: () => void;
    /** The bar's controls before the title. */
    start: Snippet;
    /** The bar's controls between the title and the view's own. */
    end?: Snippet;
  }

  let {
    mnx,
    removedBars,
    title,
    account,
    settings = $bindable(),
    pieceOnly,
    shownParts = $bindable(),
    partsOrder = $bindable(),
    ink,
    othersInk,
    onpastend,
    start,
    end,
  }: Props = $props();

  // Ink only answers the Apple Pencil, so its tools wait until this device
  // has written with one.
  const PENCIL_KEY = "allaparte.pencil";
  const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
  const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];
  // Scroll mode lays the piece out on one page too tall to fill, so the
  // engine neither breaks it nor spreads systems apart.
  const SCROLL_PAGE_HEIGHT = 1_000_000;

  let height = $state(0);
  let content = $state<DOMRectReadOnly>();
  let turned = $state(0);
  let barShown = $state(true);
  let barHeight = $state(0);
  let pencilUsed = $state(localStorage.getItem(PENCIL_KEY) !== null);
  let paletteShown = $state(true);
  let engine = $state.raw<Engine>();
  let worker = $state.raw<LayoutWorker>();
  let layout = $state.raw<DisplayList>();
  // The staff size the layout was made at, which lags the setting.
  let spatium = $state(0);
  let error = $state<string>();

  // Measured from the content box, which narrows when a scrollbar appears.
  // A clientWidth binding doesn't notice.
  const width = $derived(Math.floor(content?.width ?? 0));
  const placement = $derived(
    engine && layout
      ? inkPlacement(engine, layout, spatium, removedBars)
      : undefined,
  );
  const parts = $derived(partsOf(mnx));
  const reader = $derived(
    showParts(toReaderPresentation(mnx, settings.chordSymbols), shownParts),
  );
  const mode = $derived(settings.mode);
  const colors = $derived(palette(appearance.dark));
  // In scroll mode the music scrolls below the bar rather than under it.
  const clearance = $derived(mode === "scroll" && barShown ? barHeight : 0);
  const pages = $derived(engine && layout ? engine.measure(layout).pages : []);
  // Staff spaces: the engine puts the page number inside the top margin.
  const margins = $derived({
    top: 4 * settings.staffSize,
    right: 2 * settings.staffSize,
    bottom: 2 * settings.staffSize,
    left: 2 * settings.staffSize,
  });
  // A page shrinks to clear the bar rather than being laid out again, which
  // would move its page breaks each time the bar is shown or hidden.
  const pageScale = $derived(
    barShown && mode !== "scroll" && height ? (height - barHeight) / height : 1,
  );
  const currentTurn = $derived(Math.min(turned, lastTurn(mode, pages.length)));
  const regions = $derived(
    !engine || !layout
      ? []
      : mode === "scroll"
        ? scrollStrips(engine, layout)
        : pagesShown(mode, currentTurn, pages.length).map(wholePage),
  );

  function wholePage(index: number) {
    const { width, height } = pages[index];
    return { page: index, region: { x: 0, y: 0, width, height } };
  }

  // Strips a screen tall, because Safari limits the size of one canvas.
  function scrollStrips(engine: Engine, layout: DisplayList) {
    const { width } = pages[0];
    const systems = engine
      .systems(layout)
      .filter((system) => system.page === 0);
    const bottoms = systems.map((system) => system.y + system.height);
    // System heights stop at the staves, so leave room below the last one for
    // what hangs beneath it, as much as the engine leaves between systems.
    const gaps = systems.slice(1).map((system, i) => system.y - bottoms[i]);
    const bottom = Math.ceil(
      bottoms.at(-1)! + Math.max(margins.bottom, ...gaps),
    );
    const strips = [];
    for (let y = 0; y < bottom; y += height) {
      const region = { x: 0, y, width, height: Math.min(height, bottom - y) };
      strips.push({ page: 0, region });
    }
    return strips;
  }

  function turn(by: number) {
    if (by > 0 && onpastend && currentTurn === lastTurn(mode, pages.length)) {
      onpastend();
      return;
    }
    turned = Math.max(
      0,
      Math.min(currentTurn + by, lastTurn(mode, pages.length)),
    );
  }

  function pageHeight() {
    if (mode === "pages") return height;
    if (mode === "halves") return Math.floor(height / 2);
    return SCROLL_PAGE_HEIGHT;
  }

  // An open menu takes Escape for itself, so it closes before the bar does.
  function onkeydown(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement) return;
    const turns = mode !== "scroll";
    if (event.key === "Escape") showBar(false);
    else if (turns && FORWARD_KEYS.includes(event.key)) turn(1);
    else if (turns && BACK_KEYS.includes(event.key)) turn(-1);
    else return;
    event.preventDefault();
  }

  // The palette hides with the bar, for a clear page, and the Pencil brings
  // it back without the bar.
  function showBar(shown: boolean) {
    barShown = shown;
    paletteShown = shown;
  }

  function onpointerdown(event: PointerEvent) {
    if (event.pointerType !== "pen") return;
    paletteShown = true;
    if (pencilUsed) return;
    pencilUsed = true;
    localStorage.setItem(PENCIL_KEY, "used");
  }

  // The Apple Pencil is kept for annotations, so only fingers and mice tap.
  function onpointerup(event: PointerEvent) {
    if (event.pointerType === "pen") return;
    const main = event.currentTarget as HTMLElement;
    const x = event.clientX - main.getBoundingClientRect().left;
    const third = Math.floor((x / main.clientWidth) * 3);
    if (third === 1) showBar(!barShown);
    else if (mode !== "scroll") turn(third === 0 ? -1 : 1);
  }

  // Safari ignores the viewport's user-scalable, so pinches are refused here.
  $effect(() => {
    if (!settings.zoomLocked) return;
    const page = document.documentElement;
    const refuse = (event: Event) => event.preventDefault();
    page.style.touchAction = "pan-x pan-y";
    document.addEventListener("gesturestart", refuse);
    return () => {
      page.style.touchAction = "";
      document.removeEventListener("gesturestart", refuse);
    };
  });

  $effect(() => {
    void [layout, currentTurn];
    ink.breakGroup();
  });

  $effect(() => {
    let current: LayoutWorker | undefined;
    let closed = false;
    scoreEngine().then(
      (loaded) => {
        if (closed) return;
        engine = loaded;
        worker = current = loaded.createLayoutWorker();
      },
      (cause) => (error = String(cause)),
    );
    return () => {
      closed = true;
      current?.dispose();
    };
  });

  // A slider fires faster than the engine lays out, so layouts that would
  // only be replaced are skipped.
  const requestLayout = $derived.by(() => {
    const current = worker;
    if (!current) return;
    return latestOnly(
      async ({
        mnx,
        options,
      }: {
        mnx: Json;
        options: LayoutOptions & { spatium: number };
      }) => {
        try {
          layout = await current.layout(mnx, options);
          spatium = options.spatium;
          error = undefined;
        } catch (cause) {
          error = String(cause);
        }
      },
    );
  });

  $effect(() => {
    if (!requestLayout || !width || !height) return;
    requestLayout({
      mnx: reader,
      options: {
        pageWidth: width,
        pageSetup: { height: pageHeight(), margins },
        ...layoutSpacing(settings),
        spatium: settings.staffSize,
      },
    });
  });
</script>

<svelte:window {onkeydown} />

<div class="relative h-dvh" bind:clientHeight={height}>
  <main
    class={[
      "absolute inset-x-0 bottom-0",
      mode === "scroll" ? "overflow-y-auto" : "overflow-hidden",
    ]}
    style:top="{clearance}px"
    bind:contentRect={content}
    {onpointerdown}
    {onpointerup}
  >
    {#if engine && layout}
      <div
        class={[
          "origin-bottom transition-transform",
          mode === "halves" && "divide-y divide-m3-outline-variant",
        ]}
        style:transform="scale({pageScale})"
      >
        {#each regions as { page, region } (`${page}:${region.y}`)}
          <ScoreRegion {engine} {layout} {page} {region} palette={colors}>
            {#if placement}
              <InkLayer
                {ink}
                {placement}
                {page}
                {region}
                brushes={colors.brushes}
                others={othersInk}
              />
            {/if}
          </ScoreRegion>
        {/each}
      </div>
    {:else if !error}
      <CircularProgress class="m-auto" aria-label="Loading" />
    {/if}
  </main>
  <div class="absolute inset-x-0 top-0">
    {#if barShown}
      <div bind:clientHeight={barHeight}>
        <TopAppBar
          role="toolbar"
          aria-label="Piece"
          class="bg-m3-surface-container shadow-md shadow-m3-shadow/20"
        >
          {#snippet leading()}{@render start()}{/snippet}
          <h1 class="truncate">{title}</h1>
          {#snippet trailing()}
            {@render end?.()}
            {#if parts.length > 1}
              <PartsMenu
                {parts}
                bind:shown={shownParts}
                bind:order={partsOrder}
              />
            {/if}
            <ViewSettingsMenu bind:settings {pieceOnly} inkColors={othersInk} />
            <AccountMenu {account} />
          {/snippet}
        </TopAppBar>
      </div>
    {/if}
    {#if error}<Alert color="error">{error}</Alert>{/if}
  </div>
  {#if pencilUsed && paletteShown}
    <InkPalette {ink} />
  {/if}
</div>
