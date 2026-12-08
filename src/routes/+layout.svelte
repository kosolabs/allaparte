<script lang="ts">
  import { DialogProvider } from "kosui";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();
</script>

<DialogProvider>
  {@render children()}
</DialogProvider>
