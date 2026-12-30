<script lang="ts" module>
  // Kept from piece to piece, so a setlist plays on without them.
  const controls = $state({ shown: true });
</script>

<script lang="ts">
  import { partsOf, type PartsShown } from "#lib/parts-shown.js";
  import {
    isHalfTurned,
    isKeyTaken,
    lastTurn,
    turnOfKey,
  } from "#lib/page-turns.js";
  import { onPencilDoubleTap } from "#lib/pencil-double-tap.js";
  import { ScoreLayout } from "#lib/score-layout.svelte.js";
  import {
    isSideBySide,
    type PieceOnly,
    type ViewSettings,
  } from "#lib/view-settings.js";
  import type { Json } from "#lib/json.js";
  import type { Ink, MemberInk } from "#lib/ink.svelte.js";
  import { inkPlacement } from "#lib/ink-placement.js";
  import { appearance, palette } from "#lib/theme.svelte.js";
  import { lockZoom } from "#lib/zoom-lock.js";
  import { PenLine, SlidersHorizontal } from "@lucide/svelte";
  import { Alert, Button, CircularProgress, getToasts } from "kosui";
  import InkLayer from "./ink-layer.svelte";
  import InkPalette from "./ink-palette.svelte";
  import PieceToolbar from "./piece-toolbar.svelte";
  import ScoreRegion from "./score-region.svelte";
  import SearchButton from "./search-button.svelte";
  import ViewActions from "./view-actions.svelte";
  import ViewSheet from "./view-sheet.svelte";
  import { untrack, type Snippet } from "svelte";

  interface Props {
    mnx: Json;
    /** Bars that revisions removed, and the bars their ink moved to. */
    removedBars: ReadonlyMap<string, string>;
    settings: ViewSettings;
    pieceOnly: PieceOnly;
    shownParts: PartsShown;
    /** Every part, in the order the musician listed them. */
    partsOrder: readonly string[];
    ink: Ink;
    /** Other musicians' ink, when shown. */
    othersInk: MemberInk[];
    /** Whether to open at the last page. */
    atEnd?: boolean;
    /** Called on turning back from the first page, to what comes before. */
    onpaststart?: () => void;
    /** Called on turning past the last page, to go on to what follows. */
    onpastend?: () => void;
    /** Controls at the start of the toolbar. */
    leading: Snippet;
    /** What sits in the middle of the toolbar, gone while the controls hide. */
    center: Snippet;
    /** Controls before the toolbar's last ones, gone while they hide. */
    trailing: Snippet;
  }

  let {
    mnx,
    removedBars,
    settings = $bindable(),
    pieceOnly,
    shownParts = $bindable(),
    partsOrder = $bindable(),
    ink,
    othersInk,
    atEnd = false,
    onpaststart,
    onpastend,
    leading,
    center,
    trailing: extra,
  }: Props = $props();

  // Whether this device has written with an Apple Pencil, which the pen and
  // eraser need.
  const PENCIL_KEY = "allaparte.pencil";
  /** How far a finger moves, in pixels, before it's dragging, not tapping. */
  const DRAG_DISTANCE = 10;

  const toasts = getToasts();
  let offeringUnlock = false;
  let multiTouch = false;
  let pressedY = 0;

  let height = $state(0);
  let statusBarHeight = $state(0);
  let content = $state<DOMRectReadOnly>();
  let turned = $state(untrack(() => (atEnd ? Infinity : 0)));
  let pencilUsed = $state(localStorage.getItem(PENCIL_KEY) !== null);
  let paletteShown = $state(untrack(() => controls.shown && pencilUsed));
  let viewing = $state(false);

  // Measured from the content box, which narrows when a scrollbar appears.
  // A clientWidth binding doesn't notice.
  const width = $derived(Math.floor(content?.width ?? 0));
  const score = new ScoreLayout(() => ({
    mnx,
    shownParts,
    settings,
    width,
    height,
    statusBarHeight,
  }));
  const { engine, layout, error } = $derived(score);
  const placement = $derived(
    engine && layout
      ? inkPlacement(engine, layout, score.spatium, removedBars)
      : undefined,
  );
  const parts = $derived(partsOf(mnx));
  const mode = $derived(settings.mode);
  const sideBySide = $derived(isSideBySide(settings, { width, height }));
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
    if (by < 0 && onpaststart && currentTurn === 0) {
      onpaststart();
      return;
    }
    turned = Math.max(
      0,
      Math.min(currentTurn + by, lastTurn(mode, pages.length)),
    );
  }

  // An open menu takes Escape for itself, so it closes before the controls do.
  function onkeydown(event: KeyboardEvent) {
    if (isKeyTaken(event)) return;
    const by = mode === "scroll" ? undefined : turnOfKey(event.key);
    if (event.key === "Escape") showControls(false);
    else if (by) turn(by);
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
    if (event.pointerType === "pen") showPencil();
  }

  function showPencil() {
    paletteShown = true;
    if (pencilUsed) return;
    pencilUsed = true;
    localStorage.setItem(PENCIL_KEY, "used");
  }

  function annotate() {
    if (paletteShown) hidePalette();
    else if (pencilUsed) paletteShown = true;
    else writeText();
  }

  function writeText() {
    paletteShown = true;
    ink.tool = "text";
  }

  // Taps turn pages again once the palette is gone.
  function hidePalette() {
    paletteShown = false;
    if (ink.tool === "text") ink.tool = "pen";
  }

  // The Apple Pencil is kept for annotations, so only fingers and mice tap. A
  // pinch isn't a tap, though each finger lifts like one, and nor is dragging
  // up or down a page that doesn't scroll.
  function onpointerup(event: PointerEvent) {
    if (event.pointerType === "pen" || multiTouch) return;
    if (ink.tool === "text") return;
    if (Math.abs(event.clientY - pressedY) > DRAG_DISTANCE) return;
    const main = event.currentTarget as HTMLElement;
    const x = event.clientX - main.getBoundingClientRect().left;
    const third = Math.floor((x / main.clientWidth) * 3);
    if (third === 1) showControls(!controls.shown);
    else if (mode !== "scroll") turn(third === 0 ? -1 : 1);
  }

  // The palette hides with the controls. Where there's a Pencil it shows with
  // them too, though writing shows it on its own.
  function showControls(shown: boolean) {
    controls.shown = shown;
    if (!shown) hidePalette();
    else if (pencilUsed) paletteShown = true;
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
        hidePalette();
        return;
      }
      showPencil();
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
    style:background-color={colors.page}
    bind:contentRect={content}
    {onpointerdown}
    {onpointerup}
  >
    {#if engine && layout}
      <div class={["relative", sideBySide && "flex *:shrink-0"]}>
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
        {#if isHalfTurned(mode, currentTurn)}
          <div
            class={[
              "pointer-events-none absolute bg-m3-primary",
              sideBySide
                ? "inset-y-0 left-1/2 w-1 -translate-x-1/2"
                : "inset-x-0 top-1/2 h-1 -translate-y-1/2",
            ]}
          ></div>
        {/if}
      </div>
    {:else if !error}
      <CircularProgress
        class="fixed inset-0 m-auto"
        size="lg"
        aria-label="Loading"
      />
    {/if}
  </main>
  <div
    class="invisible absolute h-[env(safe-area-inset-top)]"
    bind:clientHeight={statusBarHeight}
  ></div>
  <!-- Taps between the groups reach the music, to hide them or turn the page -->
  <div class="pointer-events-none absolute inset-x-0 top-0">
    <PieceToolbar shown={controls.shown} {leading} {center}>
      {#snippet trailing()}
        <!-- Unmounted, so that a pedal's page turn closes what it opened -->
        {#if controls.shown}{@render extra()}{/if}
        <Button
          icon={PenLine}
          aria-label="Annotate"
          aria-expanded={paletteShown}
          variant={paletteShown ? "tonal" : "plain"}
          onclick={annotate}
        />
        <SearchButton />
        <Button
          icon={SlidersHorizontal}
          aria-label="View"
          aria-expanded={viewing}
          variant="plain"
          onclick={() => (viewing = !viewing)}
        />
      {/snippet}
    </PieceToolbar>
    {#if error}
      <Alert class="pointer-events-auto m-2" color="error">{error}</Alert>
    {/if}
  </div>
  <ViewSheet
    bind:open={viewing}
    bind:settings
    {pieceOnly}
    inkColors={othersInk}
    {parts}
    bind:shownParts
    bind:partsOrder
  />
  <ViewActions
    bind:settings
    {parts}
    bind:shownParts
    bind:partsOrder
    {ink}
    {pencilUsed}
    onwritetext={writeText}
  />
  {#if paletteShown}
    <InkPalette {ink} {pencilUsed} ondismiss={hidePalette} />
  {/if}
</div>
