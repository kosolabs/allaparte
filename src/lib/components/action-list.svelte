<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { List, ListItem } from "kosui";

  /** The category whose actions are listed. */
  const { category }: { category: string } = $props();

  const commands = getCommands();
</script>

<List>
  {#each commands.in(category) as action (action.id)}
    <ListItem onclick={action.callback}>
      {#snippet leading()}<action.icon />{/snippet}
      {action.name}
    </ListItem>
  {/each}
</List>
