<script lang="ts">
  import { DeviceSettings } from "#lib/device-settings.js";
  import sample from "#lib/sample-score.mnx?raw";
  import { boundViewSettings, changeViewSetting } from "#lib/view-settings.js";
  import { ArrowLeft } from "@lucide/svelte";
  import { Button, TopAppBar } from "kosui";
  import AppMenu from "./app-menu.svelte";
  import ChordSymbolSettings from "./chord-symbol-settings.svelte";
  import ScorePreview from "./score-preview.svelte";
  import ThemeSetting from "./theme-setting.svelte";
  import ViewSettingsControls from "./view-settings-controls.svelte";

  const { back }: { back: () => void } = $props();

  const deviceSettings = new DeviceSettings(localStorage);
  const mnx = JSON.parse(sample);

  let device = $state(deviceSettings.view);
  const settings = boundViewSettings(
    () => ({ device, piece: {} }),
    (key, value) => {
      device = changeViewSetting({ device, piece: {} }, key, value).device;
      deviceSettings.setView(device);
    },
  );
</script>

<div class="flex h-dvh flex-col">
  <TopAppBar>
    {#snippet leading()}
      <Button
        icon={ArrowLeft}
        aria-label="Back"
        variant="plain"
        onclick={back}
      />
    {/snippet}
    <h1 class="truncate">Settings</h1>
    {#snippet trailing()}
      <AppMenu />
    {/snippet}
  </TopAppBar>
  <div class="flex min-h-0 flex-1 flex-col md:flex-row">
    <section
      aria-label="Settings"
      class="flex flex-col gap-4 overflow-y-auto border-m3-outline-variant p-4 max-md:h-1/2 max-md:border-t md:w-80 md:border-r"
    >
      <p class="text-sm text-m3-on-surface-variant">
        These apply to every piece on this device, except settings you pin to a
        piece.
      </p>
      <ThemeSetting />
      <ViewSettingsControls {settings} />
      <ChordSymbolSettings bind:style={settings.chordSymbols} />
    </section>
    <ScorePreview {mnx} {settings} class="min-h-0 flex-1 max-md:order-first" />
  </div>
</div>
