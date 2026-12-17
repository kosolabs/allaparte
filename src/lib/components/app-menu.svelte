<script lang="ts">
  import { THEME_LABELS, THEMES } from "#lib/appearance.svelte.js";
  import { appearance } from "#lib/theme.svelte.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { EllipsisVertical, Settings } from "@lucide/svelte";
  import { Button, Menu, MenuDivider, MenuGroup, MenuItem } from "kosui";
</script>

<Menu placement="bottom-end">
  {#snippet trigger(props)}
    <Button
      {...props}
      variant="plain"
      icon={EllipsisVertical}
      aria-label="Menu"
    />
  {/snippet}
  <MenuGroup label="Theme">
    {#each THEMES as theme (theme)}
      <MenuItem
        checked={appearance.theme === theme}
        onSelect={() => (appearance.theme = theme)}
      >
        {THEME_LABELS[theme]}
      </MenuItem>
    {/each}
  </MenuGroup>
  <MenuDivider />
  <MenuItem onSelect={() => goto(resolve("/settings"))}>
    <Settings size={16} />
    Settings
  </MenuItem>
</Menu>
