<script lang="ts">
  import {
    Action,
    CommandPalette,
    DialogProvider,
    Shortcut,
    ToastProvider,
  } from "kosui";
  import { THEME_LABELS, THEMES } from "#lib/appearance.svelte.js";
  import { Commands, setCommands } from "#lib/commands.svelte.js";
  import NearbyInvitations from "#lib/components/nearby-invitations.svelte";
  import OfflineApp from "#lib/components/offline-app.svelte";
  import { nearby } from "#lib/nearby.svelte.js";
  import { appearance } from "#lib/theme.svelte.js";
  import { Moon, Search, Sun, SunMoon } from "@lucide/svelte";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();

  const THEME_ICONS = { light: Sun, dark: Moon, system: SunMoon };

  const commands = setCommands(new Commands());
  commands.offer(() => [
    new Action({
      id: "search",
      category: "App",
      name: "Search",
      icon: Search,
      shortcut: new Shortcut({ key: "k", mod: true }),
      // The palette needn't list itself.
      enabled: () => !commands.searching,
      callback: () => (commands.searching = true),
    }),
    ...THEMES.map(
      (theme) =>
        new Action({
          id: `theme.${theme}`,
          category: "Theme",
          name: THEME_LABELS[theme],
          icon: THEME_ICONS[theme],
          selected: () => appearance.theme === theme,
          callback: () => (appearance.theme = theme),
        }),
    ),
  ]);

  $effect(() => {
    document.documentElement.classList.toggle("dark", appearance.dark);
  });
</script>

<ToastProvider>
  <OfflineApp />
  {#if nearby.available}<NearbyInvitations />{/if}
  <DialogProvider>
    {@render children()}
    <CommandPalette
      registry={commands.registry}
      bind:open={commands.searching}
      label="Search"
      placeholder="Search scores, setlists and commands"
    />
  </DialogProvider>
</ToastProvider>
