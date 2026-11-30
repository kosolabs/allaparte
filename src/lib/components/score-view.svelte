<script lang="ts">
  import { editorUrl } from "#lib/editor.js";
  import { scoreEngine } from "#lib/engine.js";
  import { readMetadata } from "#lib/metadata.js";
  import { toReaderPresentation } from "#lib/reader-presentation.js";
  import type { Json } from "#lib/json.js";
  import type { DisplayList, Engine, LayoutWorker } from "#viritura/engine";
  import { Alert, Button, CircularProgress } from "kosui";
  import { resolve } from "$app/paths";
  import { ArrowLeft, SquarePen } from "@lucide/svelte";
  import {
    loadStaffSize,
    loadViewMode,
    saveStaffSize,
    saveViewMode,
    type ViewMode,
  } from "#lib/view-settings.js";
  import ScorePage from "./score-page.svelte";
  import ViewSettings from "./view-settings.svelte";

  interface Props {
    mnx: Json;
    ensembleId: string;
    pieceId: string;
  }

  const { mnx, ensembleId, pieceId }: Props = $props();

  const FORWARD_KEYS = ["ArrowRight", "ArrowDown", "PageDown"];
  const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];

  let width = $state(0);
  let height = $state(0);
  let mode = $state(loadViewMode());
  let pageIndex = $state(0);
  let tapDismissesMenu = false;
  let barShown = $state(true);
  let scoreIndex = $state(0);
  let staffSize = $state(loadStaffSize());
  let engine = $state.raw<Engine>();
  let worker = $state.raw<LayoutWorker>();
  let layout = $state.raw<DisplayList>();
  let error = $state<string>();

  const reader = $derived(toReaderPresentation(mnx));
  const scores = $derived((mnx.scores ?? []) as { name?: string }[]);
  const pages = $derived(engine && layout ? engine.measure(layout).pages : []);
  // Staff spaces: the engine puts the page number inside the top margin.
  const margins = $derived({
    top: 4 * staffSize,
    right: 2 * staffSize,
    bottom: 2 * staffSize,
    left: 2 * staffSize,
  });
  const currentPage = $derived(Math.min(pageIndex, pages.length - 1));
  const shown = $derived(
    mode === "pages" ? pages.slice(currentPage, currentPage + 1) : pages,
  );

  function setStaffSize(size: number) {
    staffSize = size;
    saveStaffSize(size);
  }

  function setMode(value: ViewMode) {
    mode = value;
    saveViewMode(value);
  }

  function turn(by: number) {
    pageIndex = Math.max(0, Math.min(currentPage + by, pages.length - 1));
  }

  function onkeydown(event: KeyboardEvent) {
    const target = event.target;
    if (
      mode !== "pages" ||
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement
    )
      return;
    if (FORWARD_KEYS.includes(event.key)) turn(1);
    else if (BACK_KEYS.includes(event.key)) turn(-1);
    else return;
    event.preventDefault();
  }

  function onpointerdown() {
    tapDismissesMenu = document.querySelector(":popover-open") !== null;
  }

  // The Apple Pencil is kept for annotations, so only fingers and mice tap.
  function onpointerup(event: PointerEvent) {
    if (event.pointerType === "pen" || tapDismissesMenu) return;
    const main = event.currentTarget as HTMLElement;
    const x = event.clientX - main.getBoundingClientRect().left;
    const third = Math.floor((x / main.clientWidth) * 3);
    if (third === 1) barShown = !barShown;
    else if (mode === "pages") turn(third === 0 ? -1 : 1);
  }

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

  $effect(() => {
    if (!worker || !width || !height) return;
    let stale = false;
    worker
      .layout(reader, {
        pageWidth: width,
        pageSetup: { height, margins },
        scoreIndex,
        spatium: staffSize,
      })
      .then(
        (result) => {
          if (stale) return;
          layout = result;
          error = undefined;
        },
        (cause) => {
          if (!stale) error = String(cause);
        },
      );
    return () => (stale = true);
  });
</script>

<svelte:window {onkeydown} />

<div class="relative h-dvh">
  <main
    class={[
      "h-full",
      mode === "pages" ? "overflow-hidden" : "space-y-2 overflow-y-auto",
    ]}
    bind:clientWidth={width}
    bind:clientHeight={height}
    {onpointerdown}
    {onpointerup}
  >
    {#if engine && layout}
      {#each shown as page (page.index)}
        <ScorePage {engine} {layout} {page} />
      {/each}
    {:else if !error}
      <CircularProgress class="m-auto" aria-label="Loading" />
    {/if}
  </main>
  <div class="absolute inset-x-0 top-0">
    {#if barShown}
      <header
        class="flex items-center gap-2 bg-m3-surface-container p-2 shadow-md shadow-m3-shadow/20"
      >
        <Button
          href={resolve("/e/[ensemble]", { ensemble: ensembleId })}
          icon={ArrowLeft}
          aria-label="All pieces"
          variant="plain"
        />
        <h1 class="grow truncate text-lg">
          {readMetadata(mnx).title ?? "Untitled"}
        </h1>
        {#if scores.length > 1}
          <select
            aria-label="Part"
            class="rounded border p-1"
            bind:value={scoreIndex}
          >
            {#each scores as score, index (index)}
              <option value={index}>{score.name ?? `Score ${index + 1}`}</option
              >
            {/each}
          </select>
        {/if}
        <ViewSettings
          bind:staffSize={() => staffSize, setStaffSize}
          bind:mode={() => mode, setMode}
        />
        <Button
          href={editorUrl(pieceId)}
          target="_blank"
          icon={SquarePen}
          variant="plain"
        >
          Edit in Viritura
        </Button>
      </header>
    {/if}
    {#if error}<Alert color="error">{error}</Alert>{/if}
  </div>
</div>
