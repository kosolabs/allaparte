<script lang="ts">
  import { FULL_SCORE, type Part, type PartsShown } from "#lib/parts-shown.js";
  import { Button, Menu, MenuDivider, MenuItem } from "kosui";
  import { ListMusic } from "@lucide/svelte";

  interface Props {
    parts: Part[];
    shown: PartsShown;
  }

  let { parts, shown = $bindable() }: Props = $props();

  const chosen = $derived(shown === FULL_SCORE ? [] : shown);

  function toggle(id: string) {
    shown = chosen.includes(id)
      ? chosen.filter((chosenId) => chosenId !== id)
      : [...chosen, id];
  }
</script>

<Menu placement="bottom-end">
  {#snippet trigger(props)}
    <Button {...props} icon={ListMusic} variant="plain" aria-label="Parts" />
  {/snippet}
  <MenuItem
    checked={shown === FULL_SCORE}
    keepOpen
    onSelect={() => (shown = FULL_SCORE)}
  >
    Full score
  </MenuItem>
  <MenuDivider />
  {#each parts as part (part.id)}
    {@const checked = chosen.includes(part.id)}
    <MenuItem
      {checked}
      keepOpen
      disabled={checked && chosen.length === 1}
      onSelect={() => toggle(part.id)}
    >
      {part.name}
    </MenuItem>
  {/each}
</Menu>
