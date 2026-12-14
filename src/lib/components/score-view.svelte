<script lang="ts" module>
  // Kept from piece to piece, so a setlist plays on without the bar.
  const bar = $state({ shown: true });
</script>

<script lang="ts">
  import type { Account } from "#lib/account.js";
  import { partsOf, showParts, type PartsShown } from "#lib/parts-shown.js";
  import { lastTurn } from "#lib/page-turns.js";
  import { onPencilDoubleTap } from "#lib/pencil-double-tap.js";
  import { toReaderPresentation } from "#lib/reader-presentation.js";
  import { ScoreLayout } from "#lib/score-layout.svelte.js";
  import type { PieceOnly, ViewSettings } from "#lib/view-settings.js";
  import type { Json } from "#lib/json.js";
  import type { Ink, MemberInk } from "#lib/ink.svelte.js";
  import { inkPlacement } from "#lib/ink-placement.js";
  import { appearance, palette } from "#lib/theme.svelte.js";
  import { lockZoom } from "#lib/zoom-lock.js";
  import { SlidersHorizontal } from "@lucide/svelte";
  import { Alert, Button, CircularProgress, getToasts, TopAppBar } from "kosui";
  import type { Snippet } from "svelte";
  import AccountMenu from "./account-menu.svelte";
  import InkLayer from "./ink-layer.svelte";
  import InkPalette from "./ink-palette.svelte";
  import ScoreRegion from "./score-region.svelte";
  import ViewSheet from "./view-sheet.svelte";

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
    /** Items for the More menu. */
    actions?: Snippet;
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
    actions,
  }: Props = $props();

  // Ink only answers the Apple Pencil, so its tools wait until this device
  // has written with one.
  const PENCIL_KEY = "allaparte.pencil";
  const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
  const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];
  /** How far a finger moves, in pixels, before it's dragging, not tapping. */
  const DRAG_DISTANCE = 10;

  const toasts = getToasts();
  let offeringUnlock = false;
  let multiTouch = false;
  let pressedY = 0;

  let height = $state(0);
  let content = $state<DOMRectReadOnly>();
  let turned = $state(0);
  let barHeight = $state(0);
  let pencilUsed = $state(localStorage.getItem(PENCIL_KEY) !== null);
  let paletteShown = $state(true);
  let viewing = $state(false);

  // Measured from the content box, which narrows when a scrollbar appears.
  // A clientWidth binding doesn't notice.
  const width = $derived(Math.floor(content?.width ?? 0));
  const reader = $derived(
    showParts(toReaderPresentation(mnx, settings.chordSymbols), shownParts),
  );
  const score = new ScoreLayout(() => ({
    mnx: reader,
    settings,
    width,
    height,
  }));
  const { engine, layout, error } = $derived(score);
  const placement = $derived(
    engine && layout
      ? inkPlacement(engine, layout, score.spatium, removedBars)
      : undefined,
  );
  const parts = $derived(partsOf(mnx));
  const mode = $derived(settings.mode);
  const colors = $derived(palette(appearance.dark));
  // In scroll mode the music scrolls below the bar rather than under it.
  const clearance = $derived(mode === "scroll" && bar.shown ? barHeight : 0);
  const pages = $derived(score.pages);
  // A page shrinks to clear the bar rather than being laid out again, which
  // would move its page breaks each time the bar is shown or hidden.
  const pageScale = $derived(
    bar.shown && mode !== "scroll" && height
      ? (height - barHeight) / height
      : 1,
  );
  const currentTurn = $derived(Math.min(turned, lastTurn(mode, pages.length)));
  const regions = $derived(score.regions(currentTurn));

  // Turning a page means reading, so the bar gets out of the way.
  function turn(by: number) {
    bar.shown = false;
    if (by > 0 && onpastend && currentTurn === lastTurn(mode, pages.length)) {
      onpastend();
      return;
    }
    turned = Math.max(
      0,
      Math.min(currentTurn + by, lastTurn(mode, pages.length)),
    );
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
    bar.shown = shown;
    paletteShown = shown;
  }

  // A pinch may start with one finger on the bar, so this watches the window.
  function countFingers(event: PointerEvent) {
    if (event.pointerType !== "pen") multiTouch = !event.isPrimary;
  }

  function onpointerdown(event: PointerEvent) {
    pressedY = event.clientY;
    if (event.pointerType === "pen") showPalette();
  }

  function showPalette() {
    paletteShown = true;
    if (pencilUsed) return;
    pencilUsed = true;
    localStorage.setItem(PENCIL_KEY, "used");
  }

  // The Apple Pencil is kept for annotations, so only fingers and mice tap. A
  // pinch isn't a tap, though each finger lifts like one, and nor is dragging
  // up or down a page that doesn't scroll.
  function onpointerup(event: PointerEvent) {
    if (event.pointerType === "pen" || multiTouch) return;
    if (Math.abs(event.clientY - pressedY) > DRAG_DISTANCE) return;
    const main = event.currentTarget as HTMLElement;
    const x = event.clientX - main.getBoundingClientRect().left;
    const third = Math.floor((x / main.clientWidth) * 3);
    if (third === 1) showBar(!bar.shown);
    else if (mode !== "scroll") turn(third === 0 ? -1 : 1);
  }

  async function offerUnlock() {
    if (offeringUnlock) return;
    offeringUnlock = true;
    const message = "Zoom is locked";
    if (await toasts.show({ message, action: "Unlock" })) {
      settings.zoomLocked = false;
    }
    offeringUnlock = false;
  }

  // iOS bounces even a page that fits the screen, and the screen's height
  // changes as it does, which would lay the music out again mid-bounce.
  $effect(() => {
    const { style } = document.documentElement;
    style.overscrollBehaviorY = "none";
    return () => (style.overscrollBehaviorY = "");
  });

  $effect(() => {
    if (settings.zoomLocked) return lockZoom(offerUnlock);
  });

  // Switching tools shows the palette, so the musician sees which is in use.
  $effect(() =>
    onPencilDoubleTap((action) => {
      if (action === "palette" && pencilUsed && paletteShown) {
        paletteShown = false;
        return;
      }
      showPalette();
      if (action === "eraser") ink.toggleEraser();
      if (action === "previous") ink.switchToPrevious();
    }),
  );

  $effect(() => {
    void [layout, currentTurn];
    ink.breakGroup();
  });
</script>

<svelte:window {onkeydown} onpointerdown={countFingers} />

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
      <CircularProgress
        class="fixed inset-0 m-auto"
        size="lg"
        aria-label="Loading"
      />
    {/if}
  </main>
  <div class="absolute inset-x-0 top-0">
    {#if bar.shown}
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
            <Button
              icon={SlidersHorizontal}
              aria-label="View"
              aria-expanded={viewing}
              variant="plain"
              onclick={() => (viewing = !viewing)}
            />
            <AccountMenu {account} {actions} />
          {/snippet}
        </TopAppBar>
      </div>
    {/if}
    {#if error}<Alert color="error">{error}</Alert>{/if}
  </div>
  <ViewSheet
    bind:open={viewing}
    bind:settings
    {pieceOnly}
    inkColors={othersInk}
    signedIn={account !== undefined}
    {parts}
    bind:shownParts
    bind:partsOrder
  />
  {#if pencilUsed && paletteShown}
    <InkPalette {ink} />
  {/if}
</div>
