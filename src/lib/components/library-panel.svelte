<script lang="ts" module>
  type Section = "scores" | "setlists";

  // Kept from piece to piece, so the panel opens where it was left.
  const left = $state<{ section: Section; setlistId?: string }>({
    section: "scores",
  });
</script>

<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { Importer } from "#lib/importer.svelte.js";
  import { afterNavigate } from "$app/navigation";
  import { Sheet, Tab, TabList, TabPanel, Tabs } from "kosui";
  import { untrack } from "svelte";
  import EnsembleMenu from "./ensemble-menu.svelte";
  import LibraryScores from "./library-scores.svelte";
  import LibrarySetlists from "./library-setlists.svelte";

  interface Props {
    open: boolean;
    /** The piece on screen, marked in the lists. */
    pieceId?: string;
    /** The setlist the piece on screen was opened from. */
    setlistId?: string;
  }

  let { open = $bindable(), pieceId, setlistId }: Props = $props();

  const { library } = getEnsembleSession();
  const importer = new Importer(library);

  untrack(() => {
    if (setlistId) Object.assign(left, { section: "setlists", setlistId });
  });
  afterNavigate(() => (open = false));

  // Files dropped anywhere are imported, and the panel shows how it went.
  function drop(event: DragEvent) {
    event.preventDefault();
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length === 0) return;
    left.section = "scores";
    open = true;
    importer.add(files);
  }
</script>

<svelte:window ondragover={(event) => event.preventDefault()} ondrop={drop} />

<!-- Dimmed but not blurred, like the view sheet -->
<Sheet
  bind:open
  modal
  side="start"
  aria-label="Library"
  class="w-1/2 max-w-3xl p-0 backdrop:bg-black/30 backdrop:backdrop-blur-none"
>
  <Tabs
    value={left.section}
    onChange={(value: Section) => (left.section = value)}
  >
    <div class="sticky top-0 z-10 bg-m3-surface-container-low">
      <div class="px-2 pt-2 pb-1"><EnsembleMenu /></div>
      <TabList aria-label="Library">
        <Tab value="scores">Scores</Tab>
        <Tab value="setlists">Setlists</Tab>
      </TabList>
    </div>
    <TabPanel value={left.section}>
      {#if left.section === "scores"}
        <LibraryScores {importer} currentId={setlistId ? undefined : pieceId} />
      {:else}
        <LibrarySetlists
          bind:chosenId={left.setlistId}
          current={{ pieceId, setlistId }}
        />
      {/if}
    </TabPanel>
  </Tabs>
</Sheet>
