<script lang="ts">
  import { page } from "$app/state";
  import AccountGate from "#lib/components/account-gate.svelte";
  import EnsembleGate from "#lib/components/ensemble-gate.svelte";
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();
</script>

<AccountGate>
  {#key page.params.ensemble}
    <EnsembleGate id={page.params.ensemble!}>
      {@render children()}
    </EnsembleGate>
  {/key}
</AccountGate>
