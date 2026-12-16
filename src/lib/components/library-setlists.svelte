<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import OfflineStatus from "#lib/components/offline-status.svelte";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { Entry } from "#lib/setlists.js";
  import { resolve } from "$app/paths";
  import {
    ArrowLeft,
    Check,
    ChevronRight,
    MessageSquare,
    Pencil,
    Plus,
    SeparatorHorizontal,
    TextCursorInput,
    Trash2,
    X,
  } from "@lucide/svelte";
  import { Button, getDialogs, List, ListItem, Menu, MenuItem } from "kosui";

  interface Props {
    /** The setlist shown, or none for the list of setlists. */
    chosenId: string | undefined;
    /** Whether the setlist shown is being edited. */
    editing: boolean;
    /** The piece on screen and the setlist it was opened from. */
    current: { pieceId?: string; setlistId?: string };
  }

  let {
    chosenId = $bindable(),
    editing = $bindable(),
    current,
  }: Props = $props();

  const { id: ensemble, library } = getEnsembleSession();
  const { setlists } = library;
  const dialogs = getDialogs();
  const commands = getCommands();
  const BREAK =
    "text-sm font-medium tracking-wide text-m3-on-surface-variant uppercase";

  const setlist = $derived(chosenId ? setlists.get(chosenId) : undefined);
  // Pieces are numbered in playing order; breaks aren't.
  const numbers = $derived.by(() => {
    let count = 0;
    return new Map(
      setlist?.entries
        .filter((entry) => entry.type === "piece")
        .map((entry) => [entry.id, ++count]),
    );
  });

  async function rename(id: string, name: string) {
    const renamed = await dialogs.prompt({
      icon: TextCursorInput,
      title: "Rename setlist",
      message: "What's it called?",
      input: { value: name, placeholder: "Name" },
      acceptText: "Rename",
    });
    if (renamed?.trim()) setlists.rename(id, renamed.trim());
  }

  async function remove(id: string, name: string) {
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Delete ${name}?`,
      message: "It's deleted for everyone in the ensemble. Its pieces stay.",
      acceptText: "Delete",
    });
    if (!confirmed) return;
    chosenId = undefined;
    editing = false;
    setlists.remove(id);
  }

  async function editNote(id: string, entry: Entry) {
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
    if (note !== undefined) setlists.setNote(id, entry.id, note.trim());
  }

  function leave() {
    chosenId = undefined;
    editing = false;
  }
</script>

{#if setlist}
  <div class="flex items-center gap-1 p-2">
    <Button
      icon={ArrowLeft}
      variant="plain"
      aria-label="All setlists"
      onclick={leave}
    />
    <h3 class="min-w-0 grow truncate text-lg">{setlist.name}</h3>
    {#if editing}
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
      <Button
        icon={Check}
        variant="filled"
        aria-label="Done"
        onclick={() => (editing = false)}
      />
    {:else}
      <Button
        icon={Pencil}
        variant="plain"
        aria-label="Edit setlist"
        onclick={() => (editing = true)}
      />
    {/if}
  </div>
  {#if editing}
    <List
      aria-label={setlist.name}
      handle="trailing"
      onReorder={(from, to) => setlists.move(setlist.id, from, to)}
    >
      {#each setlist.entries as entry (entry.id)}
        <ListItem
          reorderable
          class={entry.type === "break" ? BREAK : undefined}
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
      {/each}
    </List>
    <div class="flex flex-wrap gap-2 p-4">
      <Menu placement="bottom-start">
        {#snippet trigger(props)}
          <Button
            {...props}
            variant="outlined"
            icon={Plus}
            disabled={library.pieces.length === 0}
          >
            Add a piece
          </Button>
        {/snippet}
        {#each library.pieces as piece (piece.id)}
          <MenuItem
            keepOpen
            onSelect={() =>
              setlists.add(setlist.id, { type: "piece", pieceId: piece.id })}
          >
            {piece.title}
          </MenuItem>
        {/each}
      </Menu>
      <Button
        variant="outlined"
        icon={SeparatorHorizontal}
        onclick={() => setlists.add(setlist.id, { type: "break" })}
      >
        Add a set break
      </Button>
    </div>
  {:else}
    <List aria-label={setlist.name}>
      {#each setlist.entries as entry (entry.id)}
        {#if entry.type === "piece"}
          {@const marked =
            entry.pieceId === current.pieceId &&
            setlist.id === current.setlistId}
          <ListItem
            href={resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
              ensemble,
              setlist: setlist.id,
              piece: entry.pieceId,
            })}
            supporting={entry.note}
            aria-current={marked ? "page" : undefined}
            class={marked ? "bg-m3-secondary-container" : undefined}
          >
            {#snippet leading()}
              <span class="w-6 text-right text-sm">
                {numbers.get(entry.id)}
              </span>
            {/snippet}
            {library.piece(entry.pieceId)?.title}
            {#snippet trailing()}
              <OfflineStatus pieceId={entry.pieceId} />
            {/snippet}
          </ListItem>
        {:else}
          <li class={["px-4 pt-4 pb-1", BREAK]}>
            {entry.note || "Set break"}
          </li>
        {/if}
      {:else}
        <li class="p-4 text-m3-on-surface-variant">
          No pieces yet. Edit the setlist to add some.
        </li>
      {/each}
    </List>
  {/if}
{:else}
  <div class="p-4 pb-2">
    <Button
      variant="tonal"
      icon={Plus}
      onclick={() => commands.registry.call("library.new-setlist")}
    >
      New setlist
    </Button>
  </div>
  <List>
    {#each setlists.all as { id, name } (id)}
      <ListItem onclick={() => (chosenId = id)}>
        {name}
        {#snippet trailing()}<ChevronRight />{/snippet}
      </ListItem>
    {:else}
      <li class="p-4 text-m3-on-surface-variant">No setlists yet.</li>
    {/each}
  </List>
{/if}
