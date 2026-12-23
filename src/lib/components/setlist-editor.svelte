<script lang="ts">
  import { share } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { Piece } from "#lib/library.js";
  import { matches } from "#lib/search.js";
  import type { Entry } from "#lib/setlists.js";
  import {
    Check,
    MessageSquare,
    SeparatorHorizontal,
    TextCursorInput,
    Trash2,
    X,
  } from "@lucide/svelte";
  import { Button, getDialogs, Input, List, ListItem, Modal } from "kosui";
  import { SET_BREAK } from "./set-break.js";

  interface Props {
    /** The setlist being edited, or none while the editor is closed. */
    id: string | undefined;
  }

  let { id = $bindable() }: Props = $props();

  const session = getEnsembleSession();
  const { library, yours } = session;
  const { setlists } = library;
  const dialogs = getDialogs();

  let query = $state("");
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

  $effect(() => {
    if (!setlist || !added) return;
    added = false;
    entriesEl?.scrollTo({ top: entriesEl.scrollHeight });
  });

  function describe(piece: Piece) {
    const joins = !library.piece(piece.id) && `Adds it to ${session.name} too`;
    return [piece.composer, joins].filter(Boolean).join(" · ");
  }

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

  async function editNote(setlistId: string, entry: Entry) {
    const note = await dialogs.prompt({
      icon: MessageSquare,
      title: entry.type === "break" ? "Set break" : "Note",
      message:
        entry.type === "break"
          ? "A label for the break, like “Set 2”."
          : "A short note shown with the piece, like “capo 2”.",
      input: { value: entry.note ?? "", placeholder: "Note" },
      acceptText: "Save",
    });
    if (note !== undefined) setlists.setNote(setlistId, entry.id, note.trim());
  }
</script>

<Modal
  bind:open={() => setlist !== undefined, (open) => !open && close()}
  shape="none"
  aria-label="Edit setlist"
  class="h-full max-h-none w-full max-w-none bg-m3-surface p-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
>
  {#if setlist}
    <div class="flex h-full flex-col">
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
      <!-- Side by side, or one above the other on a phone held upright -->
      <div class="grid min-h-0 grow grid-rows-2 sm:grid-cols-2 sm:grid-rows-1">
        <section
          aria-label="Setlist"
          class="flex min-h-0 flex-col bg-m3-surface-container"
        >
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
                <ListItem
                  reorderable
                  supporting={entry.type === "piece" ? entry.note : undefined}
                  class={entry.type === "break" ? SET_BREAK : undefined}
                >
                  {#if entry.type === "piece"}
                    {library.piece(entry.pieceId)?.title}
                  {:else}
                    {entry.note || "Set break"}
                  {/if}
                  {#snippet trailing()}
                    <Button
                      icon={MessageSquare}
                      variant="plain"
                      aria-label={entry.type === "break" ? "Label" : "Note"}
                      onclick={() => editNote(setlist.id, entry)}
                    />
                    <Button
                      icon={X}
                      variant="plain"
                      aria-label="Take out"
                      onclick={() => setlists.removeEntry(setlist.id, entry.id)}
                    />
                  {/snippet}
                </ListItem>
              {:else}
                <li class="p-4 text-m3-on-surface-variant">
                  Tap pieces in your library to add them.
                </li>
              {/each}
            </List>
          </div>
          <div class="p-2">
            <Button
              variant="plain"
              icon={SeparatorHorizontal}
              onclick={() => add(setlist.id, { type: "break" })}
            >
              Add a set break
            </Button>
          </div>
        </section>
        <section aria-label="Your library" class="flex min-h-0 flex-col">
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
                <ListItem
                  supporting={describe(piece)}
                  onclick={() => addPiece(setlist.id, piece)}
                >
                  {piece.title}
                  {#snippet trailing()}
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
    </div>
  {/if}
</Modal>
