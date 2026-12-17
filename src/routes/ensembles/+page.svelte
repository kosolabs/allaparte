<script lang="ts">
  import { currentAccount } from "#lib/account.js";
  import YourEnsembles from "#lib/components/your-ensembles.svelte";
  import { CircularProgress } from "kosui";

  // Signed out or offline, the page still opens, with Your library.
  const account = currentAccount().catch(() => undefined);
</script>

{#await account}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then account}
  <YourEnsembles {account} />
{/await}
