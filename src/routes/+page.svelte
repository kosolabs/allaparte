<script lang="ts">
  import { currentAccount } from "#lib/account.js";
  import Home from "#lib/components/home.svelte";
  import { CircularProgress } from "kosui";

  // Offline on a device no one has signed in on, its library still opens.
  const account = currentAccount().catch(() => undefined);
</script>

{#await account}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then account}
  <Home {account} />
{/await}
