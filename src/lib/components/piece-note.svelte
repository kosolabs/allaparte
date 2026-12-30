<script lang="ts">
  import { docSubscriber } from "#lib/doc-subscriber.js";
  import { ensemblesWith, recordNoteIn } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { inkRoomId } from "#lib/ink.svelte.js";
  import { hasNote, pieceNote } from "#lib/piece-note.js";
  import { withRoom } from "#lib/room.js";
  import { StickyNote, StickyNotePlus } from "@lucide/svelte";
  import { Button } from "kosui";
  import { untrack } from "svelte";
  import type * as Y from "yjs";
  import NotePopover from "./note-popover.svelte";

  const { pieceId }: { pieceId: string } = $props();

  const session = getEnsembleSession();
  const { library, yours } = session;

  let button = $state<HTMLElement>();
  let open = $state(false);
  /** The document holding the note, while it's open. */
  let doc = $state.raw<Y.Doc>();

  const noted = $derived(library.piece(pieceId)?.hasNote ?? false);
  const subscribe = $derived(doc && docSubscriber(doc));

  $effect(() => {
    if (open) return untrack(holdOpen);
  });

  $effect(() => {
    subscribe?.();
    if (doc) library.record(pieceId, { hasNote: hasNote(doc) });
  });

  function holdOpen() {
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>();
    let held = true;
    withRoom(inkRoomId(pieceId), library.roomsFor(pieceId), async (opened) => {
      const before = hasNote(opened);
      if (held) doc = opened;
      await released;
      if (hasNote(opened) !== before) tellOthers(hasNote(opened));
    });
    return () => {
      held = false;
      doc = undefined;
      release();
    };
  }

  function tellOthers(hasNote: boolean) {
    library.record(pieceId, { hasNote });
    const others = ensemblesWith(yours.piece(pieceId)).filter(
      ({ id }) => id !== session.id,
    );
    recordNoteIn(pieceId, others, hasNote);
  }
</script>

<Button
  bind:el={button}
  icon={noted ? StickyNote : StickyNotePlus}
  variant={noted ? "tonal" : "plain"}
  aria-label={noted ? "Note" : "Add a note"}
  aria-haspopup="dialog"
  aria-expanded={open}
  onclick={() => (open = !open)}
/>
{#if doc}
  <NotePopover
    bind:open
    anchorEl={button}
    text={pieceNote(doc)}
    seenBy={ensemblesWith(yours.piece(pieceId)).map(({ name }) => name)}
  />
{/if}
