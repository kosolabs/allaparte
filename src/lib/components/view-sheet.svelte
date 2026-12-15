<script lang="ts">
  import { signIn, signOut, type Account } from "#lib/account.js";
  import type { Part, PartsShown } from "#lib/parts-shown.js";
  import type { PieceOnly, ViewSettings } from "#lib/view-settings.js";
  import { resolve } from "$app/paths";
  import { LogIn, LogOut, Settings } from "@lucide/svelte";
  import { List, ListItem, Sheet, Tab, TabList, TabPanel, Tabs } from "kosui";
  import type { Snippet } from "svelte";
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
    account: Account | undefined;
    parts: Part[];
    shownParts: PartsShown;
    /** Every part, in the order the musician listed them. */
    partsOrder: readonly string[];
    /** List items for what can be done with the piece. */
    actions?: Snippet;
  }

  let {
    open = $bindable(),
    settings = $bindable(),
    pieceOnly,
    inkColors,
    account,
    parts,
    shownParts = $bindable(),
    partsOrder = $bindable(),
    actions,
  }: Props = $props();

  type Section = "parts" | "display" | "piece";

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
      <Tab value="piece">Piece</Tab>
    </TabList>
    <TabPanel value={tab}>
      {#if tab === "parts"}
        <PartsChooser {parts} bind:shown={shownParts} bind:order={partsOrder} />
      {:else if tab === "display"}
        <div class="flex flex-col gap-4 p-4">
          <ThemeSetting />
          <ViewSettingsControls bind:settings {pieceOnly} {inkColors} />
          <!-- Signed in, the settings set once live on the Settings page -->
          {#if !account}
            <ChordSymbolSettings bind:style={settings.chordSymbols} />
          {/if}
        </div>
      {:else}
        <List>
          {@render actions?.()}
          {#if account}
            <ListItem href={resolve("/settings")}>
              {#snippet leading()}<Settings />{/snippet}
              Settings
            </ListItem>
            <ListItem onclick={signOut}>
              {#snippet leading()}<LogOut />{/snippet}
              Sign out
            </ListItem>
          {:else}
            <ListItem onclick={signIn}>
              {#snippet leading()}<LogIn />{/snippet}
              Sign in
            </ListItem>
          {/if}
        </List>
      {/if}
    </TabPanel>
  </Tabs>
</Sheet>
