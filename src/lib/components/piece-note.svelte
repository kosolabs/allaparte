<script lang="ts">
  import { docSubscriber } from "#lib/doc-subscriber.js";
  import { ensemblesWith, recordNoteIn } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { inkRoomId } from "#lib/ink.svelte.js";
  import { readNote, writeNote } from "#lib/piece-note.js";
  import { withRoom } from "#lib/room.js";
  import { Pencil, StickyNote, StickyNotePlus } from "@lucide/svelte";
  import { Button, Markdown, Popover } from "kosui";
  import { untrack } from "svelte";
  import type * as Y from "yjs";
  import NoteDialog from "./note-dialog.svelte";

  const { pieceId }: { pieceId: string } = $props();

  const session = getEnsembleSession();
  const { library, yours } = session;

  let button = $state<HTMLElement>();
  let reading = $state(false);
  let writing = $state(false);
  let draft = $state("");
  /** The document holding the note, while it's read or written. */
  let doc = $state.raw<Y.Doc>();

  const hasNote = $derived(library.piece(pieceId)?.hasNote ?? false);
  const inUse = $derived(reading || writing);
  const subscribe = $derived(doc && docSubscriber(doc));
  const note = $derived.by(() => {
    subscribe?.();
    return doc && readNote(doc);
  });

  $effect(() => {
    if (inUse) return untrack(holdOpen);
  });

  $effect(() => {
    if (note !== undefined) library.record(pieceId, { hasNote: note !== "" });
  });

  function holdOpen() {
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>();
    let held = true;
    withRoom(inkRoomId(pieceId), library.roomsFor(pieceId), (opened) => {
      if (held) {
        doc = opened;
        draft = readNote(opened);
      }
      return released;
    });
    return () => {
      held = false;
      doc = undefined;
      release();
    };
  }

  function press() {
    if (hasNote) reading = !reading;
    else writing = true;
  }

  function save(text: string) {
    if (!doc) return;
    writeNote(doc, text);
    const hasNote = text !== "";
    library.record(pieceId, { hasNote });
    const others = ensemblesWith(yours.piece(pieceId)).filter(
      ({ id }) => id !== session.id,
    );
    recordNoteIn(pieceId, others, hasNote);
  }

  function edit() {
    draft = note ?? "";
    writing = true;
    reading = false;
  }
</script>

<Button
  bind:el={button}
  icon={hasNote ? StickyNote : StickyNotePlus}
  variant={hasNote ? "tonal" : "plain"}
  aria-label={hasNote ? "Note" : "Add a note"}
  aria-haspopup="dialog"
  aria-expanded={inUse}
  onclick={press}
/>
<Popover
  bind:open={reading}
  anchorEl={button}
  placement="bottom-end"
  role="dialog"
  aria-label="Note"
  class="pointer-events-auto max-h-[70dvh] w-96 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-2xl bg-m3-surface-container text-m3-on-surface shadow-elevation-3"
>
  <div class="flex items-start gap-2 p-2 ps-4">
    <Markdown value={note ?? ""} breaks class="min-w-0 grow py-2 text-base" />
    <Button
      icon={Pencil}
      variant="plain"
      aria-label="Edit note"
      disabled={!doc}
      onclick={edit}
    />
  </div>
</Popover>
<NoteDialog
  bind:open={() => writing && doc !== undefined, (open) => (writing = open)}
  bind:text={draft}
  hint="About the piece, for everyone who has it, such as what needs fixing."
  placeholder="- Bar 12: check the bass"
  onsave={save}
/>
