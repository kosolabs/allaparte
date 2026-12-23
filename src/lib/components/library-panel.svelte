<script lang="ts" module>
  type Section = "scores" | "setlists";

  // Kept from piece to piece, so the panel opens where it was left.
  const left = $state<{ section: Section; setlistId?: string }>({
    section: "scores",
  });
</script>

<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { SCORE_FILES } from "#lib/import-score.js";
  import { Importer, type ImportChoice } from "#lib/importer.svelte.js";
  import { describeRevision } from "#lib/revision.js";
  import type { SetlistPlace } from "#lib/setlists.js";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { FileUp, ListMusic, Music, Plus, Upload } from "@lucide/svelte";
  import {
    Action,
    getDialogs,
    getToasts,
    Sheet,
    Tab,
    TabList,
    TabPanel,
    Tabs,
  } from "kosui";
  import { untrack } from "svelte";
  import LibraryScores from "./library-scores.svelte";
  import LibrarySetlists from "./library-setlists.svelte";
  import LibrarySwitcher from "./library-switcher.svelte";
  import SetlistEditor from "./setlist-editor.svelte";

  interface Props {
    open: boolean;
    /** The piece on screen, marked in the lists. */
    pieceId?: string;
    /** Where in a setlist it was opened from. */
    place?: SetlistPlace;
  }

  let { open = $bindable(), pieceId, place }: Props = $props();

  const { id: ensemble, name, library } = getEnsembleSession();
  const dialogs = getDialogs();
  const toasts = getToasts();
  const importer = new Importer(library, (piece, revision) =>
    dialogs.show<ImportChoice>({
      icon: FileUp,
      title: `Update ${piece.title}?`,
      message: `This looks like another version of ${piece.title}. ${describeRevision(revision)}`,
      actions: [
        { text: "Cancel", value: undefined, variant: "plain" },
        { text: "Import as new", value: "new", variant: "plain" },
        { text: "Update", value: "update", variant: "filled", default: true },
      ],
    }),
  );

  let input: HTMLInputElement;
  /** The setlist open in the editor. */
  let editingId = $state<string>();

  getCommands().offer(() => [
    new Action({
      id: "library.import",
      category: "Library",
      name: "Import scores",
      icon: Upload,
      callback: () => input.click(),
    }),
    new Action({
      id: "library.new-setlist",
      category: "Library",
      name: "New setlist",
      icon: Plus,
      callback: createSetlist,
    }),
    ...library.pieces.map(
      ({ id: piece, title }) =>
        new Action({
          id: `score.${piece}`,
          category: "Score",
          name: title,
          icon: Music,
          callback: () =>
            goto(resolve("/e/[ensemble]/[piece]", { ensemble, piece })),
        }),
    ),
    ...library.setlists.all.map(
      ({ id, name }) =>
        new Action({
          id: `setlist.${id}`,
          category: "Setlist",
          name,
          icon: ListMusic,
          callback: () => showSetlist(id),
        }),
    ),
  ]);

  untrack(() => {
    if (place)
      Object.assign(left, {
        section: "setlists",
        setlistId: place.setlistId,
      });
  });
  afterNavigate(() => {
    open = page.state.browsing ?? false;
    editingId = undefined;
  });

  async function createSetlist() {
    const name = await dialogs.prompt({
      icon: Plus,
      title: "New setlist",
      message: "What's it called?",
      input: { placeholder: "Name" },
      acceptText: "Create",
    });
    if (!name?.trim()) return;
    const id = library.setlists.create(name.trim());
    showSetlist(id);
    editingId = id;
  }

  function showSetlist(id: string) {
    Object.assign(left, { section: "setlists", setlistId: id });
    open = true;
  }

  function chooseFiles() {
    const files = [...(input.files ?? [])];
    input.value = "";
    importFiles(files);
  }

  // Files dropped anywhere are imported too.
  function drop(event: DragEvent) {
    event.preventDefault();
    importFiles([...(event.dataTransfer?.files ?? [])]);
  }

  // The panel shows how the import went.
  async function importFiles(files: File[]) {
    if (files.length === 0) return;
    left.section = "scores";
    open = true;
    await importer.add(files);
    for (const { existing } of importer.reports) {
      if (existing)
        toasts.show({ message: `Already in ${name}: ${existing.title}` });
    }
  }
</script>

<svelte:window ondragover={(event) => event.preventDefault()} ondrop={drop} />

<input
  bind:this={input}
  class="hidden"
  type="file"
  accept={SCORE_FILES}
  multiple
  onchange={chooseFiles}
/>

<!-- Dimmed but not blurred, like the view sheet -->
<Sheet
  bind:open
  modal
  side="start"
  aria-label="Library"
  class="max-w-3xl p-0 backdrop:bg-black/30 backdrop:backdrop-blur-none sm:w-1/2"
>
  <Tabs
    value={left.section}
    onChange={(value: Section) => (left.section = value)}
  >
    <div class="sticky top-0 z-10 bg-m3-surface-container-low">
      <LibrarySwitcher />
      <TabList aria-label="Library">
        <Tab value="scores">Scores</Tab>
        <Tab value="setlists">Setlists</Tab>
      </TabList>
    </div>
    <TabPanel value={left.section}>
      {#if left.section === "scores"}
        <LibraryScores {importer} currentId={place ? undefined : pieceId} />
      {:else}
        <LibrarySetlists
          bind:chosenId={left.setlistId}
          {place}
          onedit={(id) => (editingId = id)}
        />
      {/if}
    </TabPanel>
  </Tabs>
</Sheet>

<SetlistEditor bind:id={editingId} />
