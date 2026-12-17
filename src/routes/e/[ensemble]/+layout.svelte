<script lang="ts">
  import { page } from "$app/state";
  import EnsembleGate from "#lib/components/ensemble-gate.svelte";
  import YourLibraryGate from "#lib/components/your-library-gate.svelte";
  import { yourLibraryId } from "#lib/your-library.js";
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
</script>

{#key page.params.ensemble}
  {#if page.params.ensemble === yourLibraryId()}
    <YourLibraryGate id={page.params.ensemble}>
      {@render children()}
    </YourLibraryGate>
  {:else}
    <EnsembleGate id={page.params.ensemble!}>
      {@render children()}
    </EnsembleGate>
  {/if}
{/key}
