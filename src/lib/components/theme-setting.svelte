<script lang="ts">
  import { THEME_LABELS, THEMES } from "#lib/appearance.svelte.js";
  import { appearance } from "#lib/theme.svelte.js";
  import { ButtonGroup, ToggleButton } from "kosui";
</script>

<div class="flex flex-col gap-2 text-sm">
  Theme
  <ButtonGroup bind:value={appearance.theme} aria-label="Theme" class="w-full">
    {#each THEMES as theme (theme)}
      <ToggleButton value={theme} class="flex-1 px-1"
        >{THEME_LABELS[theme]}</ToggleButton
      >
    {/each}
  </ButtonGroup>
</div>
