<script lang="ts">
  import { DialogProvider, ToastProvider } from "kosui";
  import { appearance } from "#lib/theme.svelte.js";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();

  $effect(() => {
    document.documentElement.classList.toggle("dark", appearance.dark);
  });
</script>

<ToastProvider>
  <DialogProvider>
    {@render children()}
  </DialogProvider>
</ToastProvider>
