<script lang="ts">
  import { page } from "$app/state";
  import EnsembleGate from "#lib/components/ensemble-gate.svelte";
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
</script>

{#key page.params.ensemble}
  <EnsembleGate id={page.params.ensemble!}>
    {@render children()}
  </EnsembleGate>
{/key}
