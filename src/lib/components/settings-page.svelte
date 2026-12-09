<script lang="ts">
  import { getSignedIn } from "#lib/account.js";
  import { DeviceSettings } from "#lib/device-settings.js";
  import sample from "#lib/sample-score.mnx?raw";
  import { THEME_LABELS, THEMES } from "#lib/appearance.svelte.js";
  import { appearance } from "#lib/theme.svelte.js";
  import { boundViewSettings, changeViewSetting } from "#lib/view-settings.js";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { ArrowLeft } from "@lucide/svelte";
  import { Button, ToggleButton, ToggleGroup, TopAppBar } from "kosui";
  import AccountMenu from "./account-menu.svelte";
  import ScorePreview from "./score-preview.svelte";
  import ViewSettingsControls from "./view-settings-controls.svelte";

  const { account } = getSignedIn();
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

  let cameFromApp = false;
  afterNavigate(({ from }) => (cameFromApp ||= from !== null));

  function back() {
    if (cameFromApp) history.back();
    else goto(resolve("/"));
  }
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
      <AccountMenu {account} />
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
      <div class="flex flex-col gap-2 text-sm">
        Theme
        <ToggleGroup bind:value={appearance.theme} aria-label="Theme">
          {#each THEMES as theme (theme)}
            <ToggleButton value={theme}>{THEME_LABELS[theme]}</ToggleButton>
          {/each}
        </ToggleGroup>
      </div>
      <ViewSettingsControls {settings} />
    </section>
    <ScorePreview {mnx} {settings} class="min-h-0 flex-1 max-md:order-first" />
  </div>
</div>
