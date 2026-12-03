<script lang="ts">
  import { resolve } from "$app/paths";
  import { fetchEnsembleName } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { importScore } from "#lib/import-score.js";
  import type { MnxDiagnostic } from "#viritura/musicxml";
  import type { Piece } from "#lib/library.js";
  import { Alert, Button, getDialogs } from "kosui";
  import { Trash2, Upload } from "@lucide/svelte";
  import { untrack } from "svelte";

  interface Report {
    file: string;
    error?: string;
    diagnostics: readonly MnxDiagnostic[];
  }

  const session = getEnsembleSession();
  const { id, library } = session;

  const name = untrack(() => fetchEnsembleName(id));
  const dialogs = getDialogs();

  let input: HTMLInputElement;
  let importing = $state(false);
  let reports = $state.raw<Report[]>([]);

  async function importFiles(files: Iterable<File>) {
    importing = true;
    reports = [];
    for (const file of files) reports = [...reports, await importFile(file)];
    importing = false;
  }

  async function importFile(file: File): Promise<Report> {
    try {
      const { mnx, diagnostics } = await importScore(file);
      await library.add(mnx, file.name.replace(/\.[^.]+$/, ""));
      return { file: file.name, diagnostics };
    } catch (cause) {
      console.error(`Importing ${file.name} failed`, cause);
      return { file: file.name, error: String(cause), diagnostics: [] };
    }
  }

  async function remove(piece: Piece) {
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Delete ${piece.title}?`,
      message: "It's removed from the library for everyone in the ensemble.",
      acceptText: "Delete",
    });
    if (confirmed) library.remove(piece.id);
  }

  function chooseFiles() {
    const files = [...(input.files ?? [])];
    input.value = "";
    return importFiles(files);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer?.files.length)
      importFiles([...event.dataTransfer.files]);
  }
</script>

<svelte:window ondragover={(event) => event.preventDefault()} ondrop={drop} />

<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  <header class="flex items-center justify-between">
    <h1 class="text-2xl">
      {#await name then name}
        {name ?? "No ensemble has this link"}
      {:catch}
        Offline
      {/await}
    </h1>
    <Button
      variant="filled"
      icon={Upload}
      disabled={importing}
      onclick={() => input.click()}
    >
      {importing ? "Importing…" : "Import scores"}
    </Button>
    <input
      bind:this={input}
      class="hidden"
      type="file"
      accept=".mxl,.musicxml,.xml,.mnx,.json"
      multiple
      onchange={chooseFiles}
    />
  </header>

  <p class="flex items-center gap-2 text-sm">
    Playing as {session.member.name}
    <Button variant="text" onclick={() => session.switchMember()}>
      Not you?
    </Button>
  </p>

  {#each reports.filter((r) => r.error || r.diagnostics.length) as report (report.file)}
    <Alert color={report.error ? "error" : "secondary"}>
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

  <ul class="flex flex-col gap-2">
    {#each library.pieces as piece (piece.id)}
      <li class="flex items-center gap-2 rounded-lg border">
        <a
          class="block grow p-3"
          href={resolve("/e/[ensemble]/[piece]", {
            ensemble: id,
            piece: piece.id,
          })}
        >
          {piece.title}
          {#if piece.composer}
            <span class="text-sm opacity-70">{piece.composer}</span>
          {/if}
        </a>
        <Button
          icon={Trash2}
          variant="plain"
          aria-label="Delete {piece.title}"
          onclick={() => remove(piece)}
        />
      </li>
    {:else}
      <li>Import a MusicXML or MNX file to begin.</li>
    {/each}
  </ul>
</main>
