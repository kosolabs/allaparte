<script lang="ts">
  import { currentAccount } from "#lib/account.js";
  import Welcome from "#lib/components/welcome.svelte";
  import YourEnsembles from "#lib/components/your-ensembles.svelte";
  import { CircularProgress } from "kosui";

  // Offline on a device no one has signed in on, a file can still be opened.
  const account = currentAccount().catch(() => undefined);
</script>

{#await account}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then account}
  {#if account?.invited}
    <YourEnsembles {account} />
  {:else}
    <Welcome {account} />
  {/if}
{/await}
