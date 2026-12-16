<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { SCORE_FILES } from "#lib/import-score.js";
  import type { Importer } from "#lib/importer.svelte.js";
  import { matches } from "#lib/search.js";
  import { resolve } from "$app/paths";
  import { Upload } from "@lucide/svelte";
  import { Alert, Button, Input, List, ListItem } from "kosui";

  interface Props {
    importer: Importer;
    /** The piece on screen, opened from the library rather than a setlist. */
    currentId?: string;
  }

  const { importer, currentId }: Props = $props();

  const { id: ensemble, library } = getEnsembleSession();

  let query = $state("");
  let input: HTMLInputElement;

  const pieces = $derived(
    library.pieces.filter((piece) =>
      matches(query, piece.title, piece.composer),
    ),
  );
  const troubles = $derived(
    importer.reports.filter(
      (report) => report.error || report.diagnostics.length,
    ),
  );

  function chooseFiles() {
    const files = [...(input.files ?? [])];
    input.value = "";
    importer.add(files);
  }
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
    onclick={() => input.click()}
  />
  <input
    bind:this={input}
    class="hidden"
    type="file"
    accept={SCORE_FILES}
    multiple
    onchange={chooseFiles}
  />
</div>
{#each troubles as report (report.file)}
  <Alert class="mx-4 my-2" color={report.error ? "error" : "secondary"}>
    <details>
      <summary>
        {report.file}:
        {report.error ??
          `imported, with converter messages (${report.diagnostics.length})`}
      </summary>
      <ul class="list-disc pl-6 text-sm">
        {#each report.diagnostics as { severity, message }, index (index)}
          <li>{severity}: {message}</li>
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
      supporting={piece.composer}
      aria-current={current ? "page" : undefined}
      class={current ? "bg-m3-secondary-container" : undefined}
    >
      {piece.title}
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
