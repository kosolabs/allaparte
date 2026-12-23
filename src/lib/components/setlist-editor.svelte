<script lang="ts">
  import { share } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { Piece } from "#lib/library.js";
  import { matches } from "#lib/search.js";
  import {
    Check,
    Pencil,
    StickyNote,
    TextCursorInput,
    Trash2,
    X,
  } from "@lucide/svelte";
  import { Button, getDialogs, Input, List, ListItem, Modal } from "kosui";
  import NoteDialog from "./note-dialog.svelte";
  import NoteMark from "./note-mark.svelte";
  import PieceFacts from "./piece-facts.svelte";
  import PieceNote from "./piece-note.svelte";
  import SetlistRow from "./setlist-row.svelte";

  interface Props {
    /** The setlist being edited, or none while the editor is closed. */
    id: string | undefined;
  }

  let { id = $bindable() }: Props = $props();

  const session = getEnsembleSession();
  const { library, yours } = session;
  const { setlists } = library;
  const dialogs = getDialogs();

  const NOTE_EXAMPLE = "# Set 2\n\n- Thank the venue";

  let query = $state("");
  let writing = $state(false);
  /** The note being written, which has no entry until it's saved. */
  let draft = $state<{ entryId?: string; text: string }>({ text: "" });
  let editorEl = $state<HTMLDialogElement>();
  let entriesEl = $state<HTMLElement>();
  /** Whether an entry was added here that the list hasn't shown yet. */
  let added = false;

  // Someone else can delete the setlist, which closes the editor.
  const setlist = $derived(id ? setlists.get(id) : undefined);
  const included = $derived(
    new Set(
      setlist?.entries.map((entry) => entry.type === "piece" && entry.pieceId),
    ),
  );
  const pieces = $derived(
    yours.pieces.filter((piece) => matches(query, piece.title, piece.composer)),
  );

  // Otherwise the first button takes focus, and opens with a focus ring.
  $effect(() => editorEl?.focus());

  $effect(() => {
    if (!setlist || !added) return;
    added = false;
    entriesEl?.scrollTo({ top: entriesEl.scrollHeight });
  });

  function close() {
    id = undefined;
    query = "";
  }

  function addPiece(setlistId: string, piece: Piece) {
    if (!library.piece(piece.id)) share(piece, library);
    add(setlistId, { type: "piece", pieceId: piece.id });
  }

  function add(setlistId: string, entry: Parameters<typeof setlists.add>[1]) {
    setlists.add(setlistId, entry);
    added = true;
  }

  async function rename(setlistId: string, name: string) {
    const renamed = await dialogs.prompt({
      icon: TextCursorInput,
      title: "Rename setlist",
      message: "What's it called?",
      input: { value: name, placeholder: "Name" },
      acceptText: "Rename",
    });
    if (renamed?.trim()) setlists.rename(setlistId, renamed.trim());
  }

  async function remove(setlistId: string, name: string) {
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Delete ${name}?`,
      message: "It's deleted for everyone in the ensemble. Its pieces stay.",
      acceptText: "Delete",
    });
    if (!confirmed) return;
    close();
    setlists.remove(setlistId);
  }

  function writeNote(entryId?: string, text = "") {
    draft = { entryId, text };
    writing = true;
  }

  function saveNote(setlistId: string, note: string) {
    if (draft.entryId) setlists.setNote(setlistId, draft.entryId, note);
    else add(setlistId, { type: "note", note });
  }
</script>

<Modal
  bind:el={editorEl}
  bind:open={() => setlist !== undefined, (open) => !open && close()}
  shape="none"
  aria-label="Edit setlist"
  tabindex={-1}
  class="h-full max-h-none w-full max-w-none bg-m3-surface p-0 outline-none"
>
  {#if setlist}
    <!-- Side by side, or one above the other on a phone held upright -->
    <div class="grid h-full grid-rows-2 sm:grid-cols-2 sm:grid-rows-1">
      <section
        aria-label="Setlist"
        class="relative z-10 flex min-h-0 flex-col rounded-b-2xl bg-m3-surface-container-low pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] shadow-elevation-1 max-sm:pr-[env(safe-area-inset-right)] sm:rounded-s-none sm:rounded-e-2xl sm:pb-[env(safe-area-inset-bottom)]"
      >
        <header class="flex items-center gap-1 py-2 ps-4 pe-2">
          <h2 class="min-w-0 truncate text-lg">{setlist.name}</h2>
          <Button
            icon={TextCursorInput}
            variant="plain"
            aria-label="Rename"
            onclick={() => rename(setlist.id, setlist.name)}
          />
          <Button
            icon={Trash2}
            variant="plain"
            aria-label="Delete setlist"
            onclick={() => remove(setlist.id, setlist.name)}
          />
          <Button icon={Check} variant="filled" class="ms-auto" onclick={close}>
            Done
          </Button>
        </header>
        <div
          bind:this={entriesEl}
          class="min-h-0 grow overflow-y-auto overscroll-contain"
        >
          <List
            aria-label={setlist.name}
            handle="trailing"
            onReorder={(from, to) => setlists.move(setlist.id, from, to)}
          >
            {#each setlist.entries as entry (entry.id)}
              <SetlistRow {setlist} {entry} reorderable>
                {#snippet trailing()}
                  {#if entry.type === "piece"}
                    <PieceNote pieceId={entry.pieceId} />
                  {:else}
                    <Button
                      icon={Pencil}
                      variant="plain"
                      aria-label="Edit note"
                      onclick={() => writeNote(entry.id, entry.note)}
                    />
                  {/if}
                  <Button
                    icon={X}
                    variant="plain"
                    aria-label="Take out"
                    onclick={() => setlists.removeEntry(setlist.id, entry.id)}
                  />
                {/snippet}
              </SetlistRow>
            {:else}
              <li class="p-4 text-m3-on-surface-variant">
                Tap pieces in your library to add them.
              </li>
            {/each}
          </List>
        </div>
        <div class="p-2">
          <Button variant="plain" icon={StickyNote} onclick={() => writeNote()}>
            Add a note
          </Button>
        </div>
      </section>
      <section
        aria-label="Your library"
        class="flex min-h-0 flex-col pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] max-sm:pl-[env(safe-area-inset-left)] sm:pt-[env(safe-area-inset-top)]"
      >
        <div class="flex px-4 py-2">
          <Input
            type="search"
            bind:value={query}
            placeholder="Search your library"
            aria-label="Search your library"
            class="min-w-0 grow"
          />
        </div>
        <div class="min-h-0 grow overflow-y-auto overscroll-contain">
          <List aria-label="Your library">
            {#each pieces as piece (piece.id)}
              <ListItem onclick={() => addPiece(setlist.id, piece)}>
                {piece.title}
                {#snippet supporting()}
                  <PieceFacts
                    {piece}
                    also={library.piece(piece.id)
                      ? undefined
                      : `Adds it to ${session.name} too`}
                  />
                {/snippet}
                {#snippet trailing()}
                  <NoteMark {piece} />
                  {#if included.has(piece.id)}
                    <Check
                      class="text-m3-primary"
                      aria-label="In the setlist"
                    />
                  {/if}
                {/snippet}
              </ListItem>
            {:else}
              <li class="p-4 text-m3-on-surface-variant">
                {query.trim()
                  ? "No scores match."
                  : "Import scores into your library to add them here."}
              </li>
            {/each}
          </List>
        </div>
      </section>
    </div>
    <NoteDialog
      bind:open={writing}
      bind:text={draft.text}
      required
      hint="A page of its own between pieces, such as a set break or what to tell the audience. Everyone sees it. Its first line names it in the setlist."
      placeholder={NOTE_EXAMPLE}
      onsave={(note) => saveNote(setlist.id, note)}
    />
  {/if}
</Modal>
