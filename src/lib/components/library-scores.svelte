<script lang="ts">
  import OfflineStatus from "#lib/components/offline-status.svelte";
  import NoteMark from "#lib/components/note-mark.svelte";
  import PieceFacts from "#lib/components/piece-facts.svelte";
  import PieceMenu from "#lib/components/piece-menu.svelte";
  import { ensemblesWith, share } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import type { Importer } from "#lib/importer.svelte.js";
  import type { Piece } from "#lib/library.js";
  import { matches } from "#lib/search.js";
  import { resolve } from "$app/paths";
  import { LibraryBig, Upload } from "@lucide/svelte";
  import { Alert, Button, Input, List, ListItem, Menu, MenuItem } from "kosui";

  interface Props {
    importer: Importer;
    /** The piece on screen, opened from the library rather than a setlist. */
    currentId?: string;
  }

  const { importer, currentId }: Props = $props();

  const { id: ensemble, library, yours } = getEnsembleSession();
  const commands = getCommands();

  let query = $state("");

  const pieces = $derived(
    library.pieces.filter((piece) =>
      matches(query, piece.title, piece.composer),
    ),
  );
  const addable = $derived(
    yours === library
      ? []
      : yours.pieces.filter((piece) => !library.piece(piece.id)),
  );
  function ensemblesOf(piece: Piece) {
    return ensemblesWith(piece)
      .map(({ name }) => name)
      .join(", ");
  }

  const troubles = $derived(
    importer.reports.filter((report) => report.error || report.messages.length),
  );
</script>

<div class="flex items-center gap-2 p-4 pb-2">
  <Input
    type="search"
    bind:value={query}
    placeholder="Search"
    aria-label="Search scores"
    class="min-w-0 grow"
  />
  <Button
    icon={Upload}
    variant="tonal"
    disabled={importer.importing}
    tooltip={importer.importing ? "Importing…" : "Import scores"}
    aria-label="Import scores"
    onclick={() => commands.registry.call("library.import")}
  />
  {#if addable.length}
    <Menu placement="bottom-end">
      {#snippet trigger(props)}
        <Button
          {...props}
          icon={LibraryBig}
          variant="tonal"
          tooltip="Add from your library"
          aria-label="Add from your library"
        />
      {/snippet}
      {#each addable as piece (piece.id)}
        <MenuItem keepOpen onSelect={() => share(piece, library)}>
          {piece.title}
          <NoteMark {piece} />
        </MenuItem>
      {/each}
    </Menu>
  {/if}
</div>
{#each troubles as report (report.file)}
  <Alert class="mx-4 my-2" color={report.error ? "error" : "secondary"}>
    <details>
      <summary>
        {report.file}:
        {report.error ?? `imported, with messages (${report.messages.length})`}
      </summary>
      <ul class="list-disc pl-6 text-sm">
        {#each report.messages as message, index (index)}
          <li>{message}</li>
        {/each}
      </ul>
    </details>
  </Alert>
{/each}
<List>
  {#each pieces as piece (piece.id)}
    {@const current = piece.id === currentId}
    <ListItem
      href={resolve("/e/[ensemble]/[piece]", { ensemble, piece: piece.id })}
      aria-current={current ? "page" : undefined}
      class={current ? "bg-m3-secondary-container" : undefined}
    >
      {piece.title}
      {#snippet supporting()}
        <PieceFacts {piece} also={ensemblesOf(piece)} />
      {/snippet}
      {#snippet trailing()}
        <NoteMark {piece} />
        <OfflineStatus pieceId={piece.id} />
        <PieceMenu {piece} {current} />
      {/snippet}
    </ListItem>
  {:else}
    <li class="p-4 text-m3-on-surface-variant">
      {#if query.trim()}
        No scores match.
      {:else}
        Import MusicXML or MNX files, or drop them here, to begin.
      {/if}
    </li>
  {/each}
</List>
