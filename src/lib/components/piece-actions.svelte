<script lang="ts">
  import { editorUrl } from "#lib/editor.js";
  import { ensemblesWith, removeFromEnsembles } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { importScore, SCORE_FILES } from "#lib/import-score.js";
  import type { Revision } from "#lib/revision.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import {
    ExternalLink,
    FileUp,
    QrCode,
    TextCursorInput,
    Trash2,
  } from "@lucide/svelte";
  import { getCommands } from "#lib/commands.svelte.js";
  import { Action, getDialogs } from "kosui";
  import ShareDialog from "./share-dialog.svelte";

  interface Props {
    id: string;
    title: string;
    onrename: (title: string) => void;
  }

  const { id, title, onrename }: Props = $props();

  const { id: ensemble, name, library } = getEnsembleSession();
  const dialogs = getDialogs();

  let sharing = $state(false);
  let input: HTMLInputElement;

  getCommands().offer(() => [
    ...(library.rooms.local
      ? []
      : [
          new Action({
            id: "piece.share",
            category: "Piece",
            name: "Share",
            icon: QrCode,
            callback: () => (sharing = true),
          }),
          new Action({
            id: "piece.edit",
            category: "Piece",
            name: "Edit in Viritura",
            icon: ExternalLink,
            callback: () => window.open(editorUrl(id), "_blank"),
          }),
        ]),
    new Action({
      id: "piece.rename",
      category: "Piece",
      name: "Rename",
      icon: TextCursorInput,
      callback: rename,
    }),
    new Action({
      id: "piece.update",
      category: "Piece",
      name: "Update from a new export",
      icon: FileUp,
      callback: () => input.click(),
    }),
    library.rooms.local
      ? new Action({
          id: "piece.delete",
          category: "Piece",
          name: "Delete",
          icon: Trash2,
          callback: remove,
        })
      : new Action({
          id: "piece.remove",
          category: "Piece",
          name: `Remove from ${name}`,
          icon: Trash2,
          callback: removeFromEnsemble,
        }),
  ]);

  async function update() {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const { mnx, diagnostics } = await importScore(file);
      let updated = false;
      await library.update(id, mnx, async (revision) => {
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

  async function rename() {
    const renamed = await dialogs.prompt({
      icon: TextCursorInput,
      title: "Rename",
      message: "The new title shows for everyone who has the piece.",
      input: { value: title, placeholder: "Title" },
      acceptText: "Rename",
    });
    if (renamed?.trim()) onrename(renamed.trim());
  }

  async function remove() {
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
    await goto(resolve("/e/[ensemble]", { ensemble }));
    await removing;
  }

  async function removeFromEnsemble() {
    const confirmed = await dialogs.confirm({
      icon: Trash2,
      title: `Remove ${title} from ${name}?`,
      message: "It stays in your library, and everyone who has it keeps it.",
      acceptText: "Remove",
    });
    if (!confirmed) return;
    library.remove(id);
    await goto(resolve("/e/[ensemble]", { ensemble }));
  }
</script>

<input
  bind:this={input}
  class="hidden"
  type="file"
  accept={SCORE_FILES}
  onchange={update}
/>
<ShareDialog what={title} url={page.url.href} bind:open={sharing} />
