<script lang="ts">
  import AccountGate from "#lib/components/account-gate.svelte";
  import { DialogProvider } from "kosui";
  import type { Snippet } from "svelte";
  import "../app.css";

  const { children }: { children: Snippet } = $props();
</script>

<DialogProvider>
  <AccountGate>
    {@render children()}
  </AccountGate>
</DialogProvider>
