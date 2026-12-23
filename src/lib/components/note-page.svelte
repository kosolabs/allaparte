<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { rememberPlace } from "#lib/last-place.js";
  import { turnOfKey } from "#lib/page-turns.js";
  import {
    noteTitle,
    entryBeside,
    type Entry,
    type SetlistPlace,
  } from "#lib/setlists.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { Markdown } from "kosui";
  import { untrack } from "svelte";
  import EnsemblesSheet from "./ensembles-sheet.svelte";
  import LibraryButton from "./library-button.svelte";
  import LibraryPanel from "./library-panel.svelte";
  import PieceTitle from "./piece-title.svelte";
  import PieceToolbar from "./piece-toolbar.svelte";
  import SearchButton from "./search-button.svelte";

  const { place }: { place: SetlistPlace } = $props();

  const { id: ensemble, library } = getEnsembleSession();
  const { setlists } = library;

  const HEADINGS = ["text-5xl", "text-4xl", "text-3xl"];

  let browsing = $state(page.state.browsing ?? false);

  const setlist = $derived(setlists.get(place.setlistId));
  const note = $derived.by(() => {
    const entry = setlists.entry(place);
    return entry?.type === "note" ? entry.note : "";
  });
  const next = $derived(setlist && entryBeside(setlist, place.entryId, 1));

  untrack(() => rememberPlace(ensemble, { setlist: place }));

  function titleOf(entry: Entry) {
    return entry.type === "piece"
      ? library.piece(entry.pieceId)?.title
      : noteTitle(entry.note);
  }

  function turn(by: 1 | -1) {
    const entry = setlist && entryBeside(setlist, place.entryId, by);
    if (!entry) return;
    goto(
      resolve("/e/[ensemble]/setlists/[setlist]/[entry]", {
        ensemble,
        setlist: place.setlistId,
        entry: entry.id,
      }),
      { state: { atEnd: by < 0 } },
    );
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.target instanceof HTMLInputElement) return;
    const by = turnOfKey(event.key);
    if (!by) return;
    event.preventDefault();
    turn(by);
  }

  // Like a score's, its outer thirds turn the page.
  function onclick(event: MouseEvent) {
    if ((event.target as HTMLElement).closest("a")) return;
    const third = Math.floor((event.clientX / innerWidth) * 3);
    if (third !== 1) turn(third === 0 ? -1 : 1);
  }
</script>

<svelte:window {onkeydown} />

<div class="flex h-dvh flex-col">
  <PieceToolbar>
    {#snippet leading()}
      <EnsemblesSheet />
      <LibraryButton onclick={() => (browsing = true)} />
    {/snippet}
    {#snippet center()}
      <PieceTitle title={noteTitle(note)} {setlist} entryId={place.entryId} />
    {/snippet}
    {#snippet trailing()}<SearchButton />{/snippet}
  </PieceToolbar>
  <!-- The keys turn pages too -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <main class="flex min-h-0 grow flex-col overflow-y-auto" {onclick}>
    <Markdown
      value={note}
      breaks
      class="m-auto w-full max-w-3xl gap-6 px-8 py-6 text-2xl"
    >
      {#snippet heading({ token, children })}
        <svelte:element
          this={`h${token.depth}`}
          class={["font-medium", HEADINGS[token.depth - 1] ?? "text-2xl"]}
        >
          {@render children()}
        </svelte:element>
      {/snippet}
    </Markdown>
  </main>
  {#if next}
    <p
      class="truncate px-8 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-center text-lg text-m3-on-surface-variant"
    >
      Next: {titleOf(next)}
    </p>
  {/if}
</div>
<LibraryPanel bind:open={browsing} {place} />
