<script lang="ts">
  import { ensembleOfLink } from "#lib/ensemble-link.js";
  import { nearby } from "#lib/nearby.svelte.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { LogIn } from "@lucide/svelte";
  import { Button, Dialog, Input, List, ListItem } from "kosui";

  let { open = $bindable() }: { open: boolean } = $props();

  const FORM = "join-ensemble";
  let link = $state("");
  let error = $state<string>();

  $effect(() => {
    if (!open) return;
    link = "";
    error = undefined;
    return nearby.browse();
  });

  async function join(text: string) {
    const ensemble = ensembleOfLink(text);
    if (!ensemble) {
      error = "That isn't an ensemble's link. Ask for the one Share shows.";
      return;
    }
    open = false;
    await goto(resolve("/e/[ensemble]", { ensemble }));
  }
</script>

<Dialog bind:open icon={LogIn} title="Join ensemble">
  <div class="flex flex-col gap-4">
    {#if nearby.available}
      <section class="flex flex-col gap-1">
        <h3 class="text-sm text-m3-on-surface-variant">Nearby</h3>
        <List aria-label="Ensembles nearby">
          {#each nearby.found as ensemble (ensemble.link)}
            <ListItem onclick={() => join(ensemble.link)}>
              {ensemble.name}
            </ListItem>
          {:else}
            <li class="py-2 text-sm text-m3-on-surface-variant">
              Ensembles appear here while someone nearby has Share open.
            </li>
          {/each}
        </List>
      </section>
    {/if}
    <form
      id={FORM}
      class="flex flex-col gap-1"
      onsubmit={(event) => {
        event.preventDefault();
        join(link);
      }}
    >
      <Input bind:value={link} placeholder="Paste a link" aria-label="Link" />
      {#if error}
        <p class="text-sm text-m3-error">{error}</p>
      {/if}
    </form>
  </div>
  {#snippet actions(select)}
    <Button variant="plain" onclick={() => select(undefined)}>Cancel</Button>
    <Button variant="filled" type="submit" form={FORM} disabled={!link.trim()}>
      Join
    </Button>
  {/snippet}
</Dialog>
