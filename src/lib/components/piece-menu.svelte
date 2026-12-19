<script lang="ts">
  import { editorUrl } from "#lib/editor.js";
  import { ensemblesWith, removeFromEnsembles } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { importScore, SCORE_FILES } from "#lib/import-score.js";
  import type { Piece } from "#lib/library.js";
  import type { Revision } from "#lib/revision.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import {
    EllipsisVertical,
    ExternalLink,
    FileUp,
    QrCode,
    TextCursorInput,
    Trash2,
  } from "@lucide/svelte";
  import { Button, getDialogs, Menu, MenuItem } from "kosui";
  import ShareDialog from "./share-dialog.svelte";

  interface Props {
    piece: Piece;
    /** On screen, so taking it away leaves the ensemble's home. */
    current: boolean;
  }

  const { piece, current }: Props = $props();

  const { id: ensemble, name, library } = getEnsembleSession();
  const dialogs = getDialogs();
  const href = $derived(
    resolve("/e/[ensemble]/[piece]", { ensemble, piece: piece.id }),
  );

  let sharing = $state(false);
  let input: HTMLInputElement;

  async function rename() {
    const renamed = await dialogs.prompt({
      icon: TextCursorInput,
      title: "Rename",
      message: "The new title shows for everyone who has the piece.",
      input: { value: piece.title, placeholder: "Title" },
      acceptText: "Rename",
    });
    if (renamed?.trim()) await library.rename(piece.id, renamed.trim());
  }

  async function update() {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const { title } = piece;
    try {
      const { mnx, diagnostics } = await importScore(file);
      let updated = false;
      await library.update(piece.id, mnx, async (revision) => {
        updated = await dialogs.confirm({
          icon: FileUp,
          title: `Update ${title}?`,
          message: describe(revision),
          acceptText: "Update",
        });
        return updated;
      });
      if (updated && diagnostics.length) {
        await dialogs.alert({
          title: "Updated, with converter messages",
          message: diagnostics
            .map(({ severity, message }) => `${severity}: ${message}`)
            .join("\n"),
        });
      }
    } catch (cause) {
      console.error(`Updating ${title} failed`, cause);
      await dialogs.alert({
        title: `Couldn't update ${title}`,
        message: String(cause),
      });
    }
  }

  function describe({ added, removedBars }: Revision) {
    const bars = (count: number) => `${count} bar${count === 1 ? "" : "s"}`;
    const changes = [
      added && `${bars(added)} added`,
      removedBars.size && `${bars(removedBars.size)} removed`,
    ].filter(Boolean);
    if (changes.length === 0) return "No bars are added or removed.";
    const moves = removedBars.size
      ? " Ink on a removed bar moves to the bar before it."
      : "";
    return `${changes.join(", ")}.${moves}`;
  }

  async function remove() {
    const { id, title } = piece;
    const ensembles = await ensemblesWith(id);
    const names = new Intl.ListFormat("en").format(
      ensembles.map((ensemble) => ensemble.name),
    );
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Delete ${title}?`,
      message: ensembles.length
        ? `It leaves your library and ${names}. Everyone who has it keeps their own copy.`
        : "It leaves your library.",
      acceptText: "Delete",
    });
    if (!confirmed) return;
    library.remove(id);
    const removing = removeFromEnsembles(id, ensembles);
    await leaveIfCurrent();
    await removing;
  }

  async function removeFromEnsemble() {
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Remove ${piece.title} from ${name}?`,
      message: "It stays in your library, and everyone who has it keeps it.",
      acceptText: "Remove",
    });
    if (!confirmed) return;
    library.remove(piece.id);
    await leaveIfCurrent();
  }

  async function leaveIfCurrent() {
    if (current) await goto(resolve("/e/[ensemble]", { ensemble }));
  }
</script>

<input
  bind:this={input}
  class="hidden"
  type="file"
  accept={SCORE_FILES}
  onchange={update}
/>
<Menu placement="bottom-end">
  {#snippet trigger(props)}
    <Button
      {...props}
      icon={EllipsisVertical}
      variant="plain"
      aria-label={`More for ${piece.title}`}
    />
  {/snippet}
  {#if !library.rooms.local}
    <MenuItem onSelect={() => (sharing = true)}>
      <QrCode size={16} />
      Share
    </MenuItem>
    <MenuItem onSelect={() => window.open(editorUrl(piece.id), "_blank")}>
      <ExternalLink size={16} />
      Edit in Viritura
    </MenuItem>
  {/if}
  <MenuItem onSelect={rename}>
    <TextCursorInput size={16} />
    Rename
  </MenuItem>
  <MenuItem onSelect={() => input.click()}>
    <FileUp size={16} />
    Update from a new export
  </MenuItem>
  {#if library.rooms.local}
    <MenuItem onSelect={remove}>
      <Trash2 size={16} />
      Delete
    </MenuItem>
  {:else}
    <MenuItem onSelect={removeFromEnsemble}>
      <Trash2 size={16} />
      Remove from {name}
    </MenuItem>
  {/if}
</Menu>
{#if sharing}
  <ShareDialog
    what={piece.title}
    url={new URL(href, location.origin).href}
    bind:open={sharing}
  />
{/if}
