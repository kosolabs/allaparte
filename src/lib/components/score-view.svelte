<script lang="ts">
  import { editorUrl } from "#lib/editor.js";
  import { scoreEngine } from "#lib/engine.js";
  import { readMetadata } from "#lib/metadata.js";
  import { partsOf, showParts, type PartsShown } from "#lib/parts-shown.js";
  import { lastTurn, pagesShown } from "#lib/page-turns.js";
  import { toReaderPresentation } from "#lib/reader-presentation.js";
  import { layoutSpacing } from "#lib/view-settings.js";
  import type { Json } from "#lib/json.js";
  import { latestOnly } from "#lib/latest-only.js";
  import { Ink, MEMBER_COLORS } from "#lib/ink.svelte.js";
  import { inkPlacement } from "#lib/ink-placement.js";
  import type {
    DisplayList,
    Engine,
    LayoutOptions,
    LayoutWorker,
  } from "#viritura/engine";
  import { Alert, Button, CircularProgress } from "kosui";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { neighbors } from "#lib/setlists.js";
  import { untrack } from "svelte";
  import { ArrowLeft, SkipBack, SkipForward, SquarePen } from "@lucide/svelte";
  import type * as Y from "yjs";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import InkLayer from "./ink-layer.svelte";
  import InkPalette from "./ink-palette.svelte";
  import PartsMenu from "./parts-menu.svelte";
  import ScoreRegion from "./score-region.svelte";
  import ShareButton from "./share-button.svelte";
  import ViewSettings from "./view-settings.svelte";

  interface Props {
    mnx: Json;
    /** Bars that revisions removed, and the bars their ink moved to. */
    removedBars: ReadonlyMap<string, string>;
    pieceId: string;
    inkDoc: Y.Doc;
    /** The setlist the piece was opened from, which leads on to its next. */
    setlistId?: string;
  }

  const { mnx, removedBars, pieceId, inkDoc, setlistId }: Props = $props();
  const { id: ensembleId, library, member } = getEnsembleSession();
  const { members } = library;

  // Ink only answers the Apple Pencil, so its tools wait until this device
  // has written with one.
  const PENCIL_KEY = "allaparte.pencil";
  const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
  const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];
  // Scroll mode lays the piece out on one page too tall to fill, so the
  // engine neither breaks it nor spreads systems apart.
  const SCROLL_PAGE_HEIGHT = 1_000_000;

  const setlist = $derived(
    setlistId ? library.setlists.get(setlistId) : undefined,
  );
  const { previous, next } = $derived(
    setlist ? neighbors(setlist, pieceId) : {},
  );

  const title = $derived(
    library.piece(pieceId)?.title ?? readMetadata(mnx).title ?? "Untitled",
  );

  let height = $state(0);
  let content = $state<DOMRectReadOnly>();
  let settings = $state(members.viewSettings(member.id));
  let turned = $state(0);
  let barShown = $state(true);
  let barHeight = $state(0);
  let pencilUsed = $state(localStorage.getItem(PENCIL_KEY) !== null);
  let paletteShown = $state(true);
  let shownParts = $state<PartsShown>(
    untrack(() => members.partsShown(member.id, pieceId)),
  );
  let engine = $state.raw<Engine>();
  let worker = $state.raw<LayoutWorker>();
  let layout = $state.raw<DisplayList>();
  // The staff size the layout was made at, which lags the setting.
  let spatium = $state(0);
  let error = $state<string>();

  // Measured from the content box, which narrows when a scrollbar appears.
  // A clientWidth binding doesn't notice.
  const width = $derived(Math.floor(content?.width ?? 0));
  const ink = $derived(new Ink(inkDoc, member.id));
  // The other musicians with ink on the piece, in name order.
  const othersInk = $derived.by(() => {
    if (!settings.everyonesInk) return [];
    const { others } = ink;
    return members.all
      .filter(({ id }) => id in others)
      .map(({ id, name }, index) => ({
        id,
        name,
        color: MEMBER_COLORS[index % MEMBER_COLORS.length],
        groups: others[id],
      }));
  });
  const placement = $derived(
    engine && layout
      ? inkPlacement(engine, layout, spatium, removedBars)
      : undefined,
  );
  const parts = $derived(partsOf(mnx));
  const reader = $derived(showParts(toReaderPresentation(mnx), shownParts));
  const mode = $derived(settings.mode);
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

  // Turning past the last page of a piece in a setlist opens the next.
  function turn(by: number) {
    if (by > 0 && next && currentTurn === lastTurn(mode, pages.length)) {
      goto(pieceHref(next.pieceId));
      return;
    }
    turned = Math.max(
      0,
      Math.min(currentTurn + by, lastTurn(mode, pages.length)),
    );
  }

  function pieceHref(piece: string) {
    return resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
      ensemble: ensembleId,
      setlist: setlistId!,
      piece,
    });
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

  $effect(() => members.setViewSettings(member.id, $state.snapshot(settings)));
  $effect(() =>
    members.setPartsShown(member.id, pieceId, $state.snapshot(shownParts)),
  );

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
          <ScoreRegion {engine} {layout} {page} {region}>
            {#if placement}
              <InkLayer {ink} {placement} {page} {region} others={othersInk} />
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
      <header
        role="toolbar"
        aria-label="Piece"
        class="flex items-center gap-2 bg-m3-surface-container p-2 shadow-md shadow-m3-shadow/20"
        bind:clientHeight={barHeight}
      >
        {#if setlist}
          <Button
            href={resolve("/e/[ensemble]/setlists/[setlist]", {
              ensemble: ensembleId,
              setlist: setlist.id,
            })}
            icon={ArrowLeft}
            aria-label="Back to {setlist.name}"
            variant="plain"
          />
        {:else}
          <Button
            href={resolve("/e/[ensemble]/(library)", { ensemble: ensembleId })}
            icon={ArrowLeft}
            aria-label="All pieces"
            variant="plain"
          />
        {/if}
        <h1 class="grow truncate text-lg">
          {library.piece(pieceId)?.title ??
            readMetadata(mnx).title ??
            "Untitled"}
        </h1>
        {#if setlist}
          <Button
            href={previous && pieceHref(previous.pieceId)}
            disabled={!previous}
            icon={SkipBack}
            aria-label="Previous piece"
            variant="plain"
          />
          <Button
            href={next && pieceHref(next.pieceId)}
            disabled={!next}
            icon={SkipForward}
            aria-label="Next piece"
            variant="plain"
          />
        {/if}
        {#if parts.length > 1}
          <PartsMenu {parts} bind:shown={shownParts} />
        {/if}
        <ShareButton what={title} />
        <ViewSettings bind:settings inkColors={othersInk} />
        <Button
          href={editorUrl(pieceId)}
          target="_blank"
          icon={SquarePen}
          aria-label="Edit in Viritura"
          variant="plain"
        />
      </header>
    {/if}
    {#if error}<Alert color="error">{error}</Alert>{/if}
  </div>
  {#if pencilUsed && paletteShown}
    <InkPalette {ink} />
  {/if}
</div>
