<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { ChevronDown } from "@lucide/svelte";
  import { Menu, MenuDivider, MenuItem } from "kosui";

  const { name } = getEnsembleSession();
  const commands = getCommands();
</script>

<Menu placement="bottom-start">
  {#snippet trigger(props)}
    <button
      {...props}
      type="button"
      class="flex max-w-full items-center gap-2 rounded-full px-4 py-2 text-xl hover:bg-m3-on-surface/8 focus-visible:outline-3 focus-visible:outline-m3-secondary"
    >
      <span class="truncate">{name}</span>
      <ChevronDown class="shrink-0" size={20} />
    </button>
  {/snippet}
  {#each ["Ensemble", "Settings"] as category, index (category)}
    {#if index > 0}<MenuDivider />{/if}
    {#each commands.in(category) as action (action.id)}
      <MenuItem onSelect={action.callback}>
        <action.icon size={16} />
        {action.name}
      </MenuItem>
    {/each}
  {/each}
</Menu>
