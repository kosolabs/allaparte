<script lang="ts">
  import { sharedText } from "#lib/shared-text.js";
  import { MarkdownEditor, Popover } from "kosui";
  import { untrack, type ComponentProps } from "svelte";
  import type * as Y from "yjs";

  interface Props {
    open: boolean;
    anchorEl: HTMLElement | undefined;
    text: Y.Text;
    /** The names of the ensembles that see it. */
    seenBy: string[];
  }

  let { open = $bindable(), anchorEl, text, seenBy }: Props = $props();

  let view = $state.raw<ComponentProps<typeof MarkdownEditor>["view"]>();

  const note = $derived(sharedText(text));
  const hint = $derived.by(() => {
    if (seenBy.length === 0) return "A note for yourself";
    if (seenBy.length > 1) return "A note for everyone with this piece";
    return `A note for everyone in ${seenBy[0]}`;
  });

  // Reading a note shouldn't bring up the keyboard, but starting one should.
  $effect(() => {
    if (view && untrack(() => note.value === "")) view.focus();
  });
</script>

<Popover
  bind:open
  {anchorEl}
  placement="bottom-end"
  role="dialog"
  aria-label="Note"
  class="pointer-events-auto w-96 max-w-[calc(100vw-1rem)] rounded-2xl bg-m3-surface-container text-m3-on-surface shadow-elevation-3"
>
  <MarkdownEditor
    bind:value={note.value}
    bind:view
    variant="plain"
    breaks
    placeholder={hint}
    aria-label="Note"
    class="max-h-[40dvh] min-h-24 rounded-2xl"
  />
</Popover>
