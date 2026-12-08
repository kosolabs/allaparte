<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { getSignedIn } from "#lib/account.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import AccountMenu from "./account-menu.svelte";
  import ShareButton from "./share-button.svelte";
  import type { Entry } from "#lib/setlists.js";
  import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    Check,
    MessageSquare,
    Pencil,
    Plus,
    SeparatorHorizontal,
    TextCursorInput,
    Trash2,
    X,
  } from "@lucide/svelte";
  import { Alert, Button, getDialogs, Menu, MenuItem, TopAppBar } from "kosui";

  const { id }: { id: string } = $props();

  const { account } = getSignedIn();
  const { id: ensemble, library } = getEnsembleSession();
  const { setlists } = library;
  const dialogs = getDialogs();

  let editing = $state(false);

  const setlist = $derived(setlists.get(id));
  // Pieces are numbered in playing order; breaks aren't.
  const numbers = $derived.by(() => {
    let count = 0;
    return new Map(
      setlist?.entries
        .filter((entry) => entry.type === "piece")
        .map((entry) => [entry.id, ++count]),
    );
  });

  async function editNote(entry: Entry) {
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

  async function rename() {
    const name = await dialogs.prompt({
      icon: TextCursorInput,
      title: "Rename setlist",
      message: "What's it called?",
      input: { value: setlist?.name ?? "", placeholder: "Name" },
      acceptText: "Rename",
    });
    if (name?.trim()) setlists.rename(id, name.trim());
  }

  async function remove() {
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Delete ${setlist?.name}?`,
      message: "It's deleted for everyone in the ensemble. Its pieces stay.",
      acceptText: "Delete",
    });
    if (!confirmed) return;
    await goto(resolve("/e/[ensemble]/(library)/setlists", { ensemble }));
    setlists.remove(id);
  }
</script>

<TopAppBar>
  {#snippet leading()}
    <Button
      href={resolve("/e/[ensemble]/(library)/setlists", { ensemble })}
      icon={ArrowLeft}
      aria-label="All setlists"
      variant="plain"
    />
  {/snippet}
  <h1 class="truncate">{setlist?.name ?? "Setlist"}</h1>
  {#snippet trailing()}
    {#if setlist}
      <ShareButton what={setlist.name} />
      {#if editing}
        <Button
          icon={TextCursorInput}
          variant="plain"
          aria-label="Rename"
          onclick={rename}
        />
        <Button
          icon={Trash2}
          variant="plain"
          aria-label="Delete setlist"
          onclick={remove}
        />
        <Button variant="filled" icon={Check} onclick={() => (editing = false)}>
          Done
        </Button>
      {:else}
        <Button
          variant="outlined"
          icon={Pencil}
          onclick={() => (editing = true)}
        >
          Edit
        </Button>
      {/if}
    {/if}
    <AccountMenu {account} />
  {/snippet}
</TopAppBar>
<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  {#if !setlist}
    <Alert color="error">This setlist was deleted.</Alert>
  {:else}
    <ol class="flex flex-col gap-2">
      {#each setlist.entries as entry, index (entry.id)}
        <li
          class={[
            "flex items-center gap-2",
            entry.type === "piece" ? "rounded-lg border" : "px-3 pt-2",
          ]}
        >
          {#if entry.type === "piece"}
            {@const piece = library.piece(entry.pieceId)}
            <a
              class="flex grow items-baseline gap-3 p-3"
              href={resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
                ensemble,
                setlist: id,
                piece: entry.pieceId,
              })}
            >
              <span class="w-6 text-right text-sm opacity-70">
                {numbers.get(entry.id)}
              </span>
              <span class="flex flex-col">
                {piece?.title}
                {#if entry.note}
                  <span class="text-sm opacity-70">{entry.note}</span>
                {/if}
              </span>
            </a>
          {:else}
            <span
              class="grow border-b pb-1 text-sm font-medium tracking-wide uppercase opacity-70"
            >
              {entry.note || "Set break"}
            </span>
          {/if}
          {#if editing}
            <div class="flex shrink-0 pr-1">
              <Button
                icon={ArrowUp}
                variant="plain"
                aria-label="Move up"
                disabled={index === 0}
                onclick={() => setlists.move(id, entry.id, -1)}
              />
              <Button
                icon={ArrowDown}
                variant="plain"
                aria-label="Move down"
                disabled={index === setlist.entries.length - 1}
                onclick={() => setlists.move(id, entry.id, 1)}
              />
              <Button
                icon={MessageSquare}
                variant="plain"
                aria-label={entry.type === "break" ? "Label" : "Note"}
                onclick={() => editNote(entry)}
              />
              <Button
                icon={X}
                variant="plain"
                aria-label="Take out"
                onclick={() => setlists.removeEntry(id, entry.id)}
              />
            </div>
          {/if}
        </li>
      {:else}
        <li>No pieces yet. Edit the setlist to add some.</li>
      {/each}
    </ol>

    {#if editing}
      <div class="flex flex-wrap gap-2">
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
                setlists.add(id, { type: "piece", pieceId: piece.id })}
            >
              {piece.title}
            </MenuItem>
          {/each}
        </Menu>
        <Button
          variant="outlined"
          icon={SeparatorHorizontal}
          onclick={() => setlists.add(id, { type: "break" })}
        >
          Add a set break
        </Button>
      </div>
    {/if}
  {/if}
</main>
