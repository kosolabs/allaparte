<script lang="ts">
  import type { Part, PartsShown } from "#lib/parts-shown.js";
  import type { PieceOnly, ViewSettings } from "#lib/view-settings.js";
  import { Sheet, Tab, TabList, TabPanel, Tabs } from "kosui";
  import { getCommands } from "#lib/commands.svelte.js";
  import ActionList from "./action-list.svelte";
  import ChordSymbolSettings from "./chord-symbol-settings.svelte";
  import PartsChooser from "./parts-chooser.svelte";
  import ThemeSetting from "./theme-setting.svelte";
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

  type Section = "parts" | "display" | "piece";

  const commands = getCommands();
  const pieceActions = $derived(commands.in("Piece").length > 0);

  let chosen = $state<Section>("parts");
  // A piece of one part has nothing to choose.
  const tab = $derived(
    chosen === "parts" && parts.length < 2 ? "display" : chosen,
  );
</script>

<!-- Dimmed but not blurred, so a change shows on the music behind -->
<Sheet
  bind:open
  modal
  aria-label="View"
  class="p-0 backdrop:bg-black/30 backdrop:backdrop-blur-none"
>
  <Tabs value={tab} onChange={(value: Section) => (chosen = value)}>
    <TabList
      aria-label="View"
      class="sticky top-0 z-10 bg-m3-surface-container-low"
    >
      {#if parts.length > 1}<Tab value="parts">Parts</Tab>{/if}
      <Tab value="display">Display</Tab>
      {#if pieceActions}<Tab value="piece">Piece</Tab>{/if}
    </TabList>
    <TabPanel value={tab}>
      {#if tab === "parts"}
        <PartsChooser {parts} bind:shown={shownParts} bind:order={partsOrder} />
      {:else if tab === "display"}
        <div class="flex flex-col gap-4 p-4">
          <ThemeSetting />
          <ViewSettingsControls bind:settings {pieceOnly} {inkColors} />
          {#if !signedIn}
            <ChordSymbolSettings bind:style={settings.chordSymbols} />
          {/if}
        </div>
      {:else if pieceActions}
        <ActionList category="Piece" />
      {/if}
    </TabPanel>
  </Tabs>
</Sheet>
