<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { SetlistPlace } from "#lib/setlists.js";
  import { Pencil } from "@lucide/svelte";
  import { Button } from "kosui";
  import NotePopover from "./note-popover.svelte";

  interface Props {
    place: SetlistPlace;
    open: boolean;
  }

  let { place, open = $bindable() }: Props = $props();

  const session = getEnsembleSession();
  const { library } = session;
  const { setlists } = library;

  let button = $state<HTMLElement>();

  const text = $derived(setlists.noteText(place.entryId));

  $effect(() => {
    if (open) return removeIfEmpty;
  });

  function removeIfEmpty() {
    if (text?.toString().trim() === "") {
      setlists.removeEntry(place.setlistId, place.entryId);
    }
  }
</script>

<Button
  bind:el={button}
  icon={Pencil}
  variant="plain"
  aria-label="Edit note"
  aria-haspopup="dialog"
  aria-expanded={open}
  onclick={() => (open = !open)}
/>
{#if text}
  <NotePopover
    bind:open
    anchorEl={button}
    {text}
    seenBy={library.rooms.local ? [] : [session.name]}
  />
{/if}
