<script lang="ts">
  import { rememberEnsemble, storedName } from "#lib/ensemble.js";
  import { setEnsembleSession } from "#lib/ensemble-session.js";
  import { mergeCopy } from "#lib/merge-copy.js";
  import { Library, type Piece } from "#lib/library.js";
  import type { Member } from "#lib/members.js";
  import { describeRevision } from "#lib/revision.js";
  import {
    renameYourself,
    yourLibraryId,
    yourself,
  } from "#lib/your-library.js";
  import { CopyMinus } from "@lucide/svelte";
  import { Alert, CircularProgress, getDialogs, getToasts } from "kosui";
  import { onDestroy, untrack, type Snippet } from "svelte";

  const { id, children }: { id: string; children: Snippet } = $props();

  const UNNAMED = "Untitled ensemble";
  const dialogs = getDialogs();
  const toasts = getToasts();
  const yours = new Library(yourLibraryId(), { local: true });
  let library = $state.raw<Library>();
  let you = $state.raw<Member>();
  let destroyed = false;

  const ready = untrack(() => open(id));
  onDestroy(() => {
    destroyed = true;
    library?.close();
    yours.close();
  });

  async function open(id: string) {
    const member = await yourself(yours);
    if (destroyed) return;
    const opened = new Library(id, { local: false });
    library = opened;
    await opened.ready;
    // The name this device knows it by, if its document has none.
    const known = storedName(id);
    if (!opened.name && known) opened.name = known;
    const joining = !opened.members.all.some(({ id }) => id === member.id);
    opened.members.join(member);
    you = member;
    if (joining) introduce(opened, member);
  }

  async function introduce(opened: Library, member: Member) {
    const ensemble = opened.name ?? UNNAMED;
    const message = `You're ${member.name} in ${ensemble}`;
    if (!(await toasts.show({ message, action: "Change" }))) return;
    const name = await renameYourself(dialogs, yours);
    if (name) opened.members.join({ id: member.id, name });
  }

  $effect(() => {
    if (you) rememberEnsemble({ id, name: library!.name ?? UNNAMED });
  });

  // Everything in the ensemble is in your library too, and stays there.
  $effect(() => {
    if (!you) return;
    const pieces = library!.pieces;
    untrack(() => {
      const copies = pieces.flatMap((piece) => {
        if (yours.piece(piece.id) || !piece.bars) return [];
        const copy = yours.versionOf(piece.bars);
        return copy && !copy.ensembles?.length ? [{ piece, copy }] : [];
      });
      yours.track(id, pieces);
      for (const { piece, copy } of copies) merge(piece, copy);
    });
  });

  // Importing a piece on two devices leaves you a copy of your own beside
  // the ensemble's.
  async function merge(piece: Piece, copy: Piece) {
    const ensemble = library!.name ?? UNNAMED;
    try {
      await mergeCopy(yours, you!.id, copy.id, piece.id, (revision) =>
        dialogs.confirm({
          icon: CopyMinus,
          title: `Merge your ${copy.title} into ${ensemble}'s?`,
          message: `${ensemble}'s ${piece.title} is another version of yours. ${describeRevision(revision)} Merging moves your ink, parts and setlist entries to ${ensemble}'s and removes your copy.`,
          cancelText: "Keep two copies",
          acceptText: "Merge",
        }),
      );
    } catch (cause) {
      console.error(`Merging into ${ensemble}'s ${piece.title} failed`, cause);
      await dialogs.alert({
        title: `Couldn't merge your ${copy.title} into ${ensemble}'s`,
        message: String(cause),
      });
    }
  }

  setEnsembleSession({
    get id() {
      return id;
    },
    get name() {
      return library!.name ?? UNNAMED;
    },
    get library() {
      return library!;
    },
    get member() {
      return you!;
    },
    yours,
  });
</script>

{#await ready}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then}
  {@render children()}
{:catch error}
  <Alert class="m-4" color="error">{error.message}</Alert>
{/await}
