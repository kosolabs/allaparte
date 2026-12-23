<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import type { SetlistPlace } from "#lib/setlists.js";
  import { ArrowLeft, ChevronRight, Pencil, Plus } from "@lucide/svelte";
  import { Button, List, ListItem } from "kosui";
  import SetlistOrder from "./setlist-order.svelte";

  interface Props {
    /** The setlist shown, or none for the list of setlists. */
    chosenId: string | undefined;
    /** Where in a setlist the piece on screen was opened from. */
    place?: SetlistPlace;
    onedit: (id: string) => void;
  }

  let { chosenId = $bindable(), place, onedit }: Props = $props();

  const { library } = getEnsembleSession();
  const { setlists } = library;
  const commands = getCommands();

  const setlist = $derived(chosenId ? setlists.get(chosenId) : undefined);
</script>

{#if setlist}
  <div class="flex items-center gap-1 p-2">
    <Button
      icon={ArrowLeft}
      variant="plain"
      aria-label="All setlists"
      onclick={() => (chosenId = undefined)}
    />
    <h3 class="min-w-0 grow truncate text-lg">{setlist.name}</h3>
    <Button
      icon={Pencil}
      variant="plain"
      aria-label="Edit setlist"
      onclick={() => onedit(setlist.id)}
    />
  </div>
  <SetlistOrder
    {setlist}
    currentId={setlist.id === place?.setlistId ? place.entryId : undefined}
  />
{:else}
  <div class="p-4 pb-2">
    <Button
      variant="tonal"
      icon={Plus}
      onclick={() => commands.registry.call("library.new-setlist")}
    >
      New setlist
    </Button>
  </div>
  <List>
    {#each setlists.all as { id, name } (id)}
      <ListItem onclick={() => (chosenId = id)}>
        {name}
        {#snippet trailing()}<ChevronRight />{/snippet}
      </ListItem>
    {:else}
      <li class="p-4 text-m3-on-surface-variant">No setlists yet.</li>
    {/each}
  </List>
{/if}
