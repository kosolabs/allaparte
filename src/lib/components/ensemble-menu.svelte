<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { yourEnsembles } from "#lib/ensemble.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { YOUR_LIBRARY_NAME, yourLibraryId } from "#lib/your-library.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { ChevronDown } from "@lucide/svelte";
  import { Menu, MenuDivider, MenuItem } from "kosui";

  const { id, name } = getEnsembleSession();
  const commands = getCommands();

  // Read each time the menu opens, since joining one adds to them.
  function places() {
    return [
      { id: yourLibraryId(), name: YOUR_LIBRARY_NAME },
      ...yourEnsembles(),
    ];
  }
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
  {#each places() as place (place.id)}
    <MenuItem
      checked={place.id === id}
      onSelect={() => goto(resolve("/e/[ensemble]", { ensemble: place.id }))}
    >
      {place.name}
    </MenuItem>
  {/each}
  {#each ["Ensembles", "Ensemble", "Settings"] as category (category)}
    <MenuDivider />
    {#each commands.in(category) as action (action.id)}
      <MenuItem onSelect={action.callback}>
        <action.icon size={16} />
        {action.name}
      </MenuItem>
    {/each}
  {/each}
</Menu>
