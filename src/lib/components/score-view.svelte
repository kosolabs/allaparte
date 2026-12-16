<script lang="ts" module>
  // Kept from piece to piece, so a setlist plays on without them.
  const controls = $state({ shown: true });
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
  import { ChevronDown, SlidersHorizontal } from "@lucide/svelte";
  import { Alert, Button, CircularProgress, getToasts } from "kosui";
  import type { Snippet } from "svelte";
  import InkLayer from "./ink-layer.svelte";
  import InkPalette from "./ink-palette.svelte";
  import ScoreRegion from "./score-region.svelte";
  import ViewSheet from "./view-sheet.svelte";

  interface Props {
    mnx: Json;
    /** Bars that revisions removed, and the bars their ink moved to. */
    removedBars: ReadonlyMap<string, string>;
    title: string;
    /** Whoever is signed in. */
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
    /** Called on tapping the title, which then opens the library. */
    ontitle?: () => void;
    /** The controls before the title. */
    start: Snippet;
    /** List items for what can be done with the piece. */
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
    ontitle,
    start,
    actions,
  }: Props = $props();

  // Ink only answers the Apple Pencil, so its tools wait until this device
  // has written with one.
  const PENCIL_KEY = "allaparte.pencil";
  const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
  const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];
  const GROUP =
    "pointer-events-auto flex h-12 items-center gap-1 rounded-full bg-m3-surface-container shadow-elevation-3";
  /** How far a finger moves, in pixels, before it's dragging, not tapping. */
  const DRAG_DISTANCE = 10;

  const toasts = getToasts();
  let offeringUnlock = false;
  let multiTouch = false;
  let pressedY = 0;

  let height = $state(0);
  let controlsHeight = $state(0);
  let content = $state<DOMRectReadOnly>();
  let turned = $state(0);
  let pencilUsed = $state(localStorage.getItem(PENCIL_KEY) !== null);
  let paletteShown = $state(controls.shown);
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
    controlsHeight,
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
  const pages = $derived(score.pages);
  const currentTurn = $derived(Math.min(turned, lastTurn(mode, pages.length)));
  const regions = $derived(score.regions(currentTurn));

  // Turning a page means reading, so the controls get out of the way.
  function turn(by: number) {
    showControls(false);
    if (by > 0 && onpastend && currentTurn === lastTurn(mode, pages.length)) {
      onpastend();
      return;
    }
    turned = Math.max(
      0,
      Math.min(currentTurn + by, lastTurn(mode, pages.length)),
    );
  }

  // An open menu takes Escape for itself, so it closes before the controls do.
  function onkeydown(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement) return;
    const turns = mode !== "scroll";
    if (event.key === "Escape") showControls(false);
    else if (turns && FORWARD_KEYS.includes(event.key)) turn(1);
    else if (turns && BACK_KEYS.includes(event.key)) turn(-1);
    else return;
    event.preventDefault();
  }

  // A pinch may start with one finger on the controls, so this watches the
  // window.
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
    if (third === 1) showControls(!controls.shown);
    else if (mode !== "scroll") turn(third === 0 ? -1 : 1);
  }

  // The Pencil's palette shows and hides with the controls, though writing
  // shows it on its own.
  function showControls(shown: boolean) {
    controls.shown = shown;
    paletteShown = shown;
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
      if (action !== "palette") ink.toggleEraser();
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
      "absolute inset-0",
      mode === "scroll" ? "overflow-y-auto" : "overflow-hidden",
    ]}
    bind:contentRect={content}
    {onpointerdown}
    {onpointerup}
  >
    {#if engine && layout}
      <div class={[mode === "halves" && "divide-y divide-m3-outline-variant"]}>
        {#each regions as { page, region } (`${page}:${region.y}`)}
          <ScoreRegion {engine} {layout} {page} {region} palette={colors}>
            {#if placement}
              <InkLayer
                {ink}
                {placement}
                {page}
                {region}
                inkColor={colors.ink}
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
  <!-- Taps between the groups reach the music, to hide them or turn the page -->
  <div class="pointer-events-none absolute inset-x-0 top-0">
    <!-- Measured even while hidden: the page keeps its height clear -->
    <div
      class="ps-[calc(env(safe-area-inset-left)+0.5rem)] pe-[calc(env(safe-area-inset-right)+0.5rem)] pt-[calc(env(safe-area-inset-top)+0.5rem)]"
      bind:clientHeight={controlsHeight}
    >
      <div
        role="toolbar"
        aria-label="Piece"
        class={["flex items-center gap-2", !controls.shown && "invisible"]}
      >
        <div class={[GROUP, "px-1"]}>{@render start()}</div>
        <div class="flex min-w-0 grow justify-center">
          <h1 class={[GROUP, "min-w-0 text-lg"]}>
            {#if ontitle}
              <button
                type="button"
                aria-haspopup="dialog"
                class="flex h-full min-w-0 items-center gap-2 rounded-full ps-5 pe-4 hover:bg-m3-on-surface/8 focus-visible:outline-3 focus-visible:outline-m3-secondary"
                onclick={ontitle}
              >
                <span class="truncate">{title}</span>
                <ChevronDown class="shrink-0" size={20} />
              </button>
            {:else}
              <span class="truncate px-5">{title}</span>
            {/if}
          </h1>
        </div>
        <div class={[GROUP, "px-1"]}>
          <Button
            icon={SlidersHorizontal}
            aria-label="View"
            aria-expanded={viewing}
            variant="plain"
            onclick={() => (viewing = !viewing)}
          />
        </div>
      </div>
    </div>
    {#if error}
      <Alert class="pointer-events-auto m-2" color="error">{error}</Alert>
    {/if}
  </div>
  <ViewSheet
    bind:open={viewing}
    bind:settings
    {pieceOnly}
    inkColors={othersInk}
    {account}
    {actions}
    {parts}
    bind:shownParts
    bind:partsOrder
  />
  {#if pencilUsed && paletteShown}
    <InkPalette {ink} ondismiss={() => (paletteShown = false)} />
  {/if}
</div>
