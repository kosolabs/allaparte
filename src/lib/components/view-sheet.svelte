<script lang="ts">
  import type { Part, PartsShown } from "#lib/parts-shown.js";
  import type { PieceOnly, ViewSettings } from "#lib/view-settings.js";
  import { X } from "@lucide/svelte";
  import { Button, Sheet, Tab, TabList, TabPanel, Tabs } from "kosui";
  import ChordSymbolSettings from "./chord-symbol-settings.svelte";
  import PartsChooser from "./parts-chooser.svelte";
  import ViewSettingsControls from "./view-settings-controls.svelte";

  interface Props {
    open: boolean;
    settings: ViewSettings;
    pieceOnly?: PieceOnly;
    /** The other musicians whose ink is shown, and its color. */
    inkColors: { id: string; name: string; color: string }[];
    /** Signed in, the settings set once live on the Settings page. */
    signedIn: boolean;
    parts: Part[];
    shownParts: PartsShown;
    /** Every part, in the order the musician listed them. */
    partsOrder: readonly string[];
  }

  let {
    open = $bindable(),
    settings = $bindable(),
    pieceOnly,
    inkColors,
    signedIn,
    parts,
    shownParts = $bindable(),
    partsOrder = $bindable(),
  }: Props = $props();

  let tab = $state<"parts" | "display">("parts");
</script>

{#snippet close()}
  <Button
    variant="plain"
    icon={X}
    tooltip="Close"
    onclick={() => (open = false)}
  />
{/snippet}

{#snippet display()}
  <div class="flex flex-col gap-4 p-4">
    <ViewSettingsControls bind:settings {pieceOnly} {inkColors} />
    {#if !signedIn}
      <ChordSymbolSettings bind:style={settings.chordSymbols} />
    {/if}
  </div>
{/snippet}

<Sheet bind:open aria-label="View" class="p-0">
  {#if parts.length > 1}
    <Tabs bind:value={tab}>
      <div
        class="sticky top-0 z-10 flex items-center gap-2 bg-m3-surface-container-low pe-2 shadow-[inset_0_-1px_0_var(--color-m3-outline-variant)]"
      >
        <TabList aria-label="View" class="flex-1 shadow-none">
          <Tab value="parts">Parts</Tab>
          <Tab value="display">Display</Tab>
        </TabList>
        {@render close()}
      </div>
      <TabPanel value={tab}>
        {#if tab === "parts"}
          <PartsChooser
            {parts}
            bind:shown={shownParts}
            bind:order={partsOrder}
          />
        {:else}
          {@render display()}
        {/if}
      </TabPanel>
    </Tabs>
  {:else}
    <div
      class="sticky top-0 z-10 flex items-center justify-between bg-m3-surface-container-low ps-4 pe-2 pt-2"
    >
      <h2 class="text-xl">Display</h2>
      {@render close()}
    </div>
    {@render display()}
  {/if}
</Sheet>
