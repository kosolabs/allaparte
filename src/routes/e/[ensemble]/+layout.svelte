<script lang="ts">
  import { page } from "$app/state";
  import AccountGate from "#lib/components/account-gate.svelte";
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
    <AccountGate>
      <EnsembleGate id={page.params.ensemble!}>
        {@render children()}
      </EnsembleGate>
    </AccountGate>
  {/if}
{/key}
