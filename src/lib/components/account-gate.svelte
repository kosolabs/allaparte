<script lang="ts">
  import { setSignedIn, signedInAccount, type Account } from "#lib/account.js";
  import { Alert, CircularProgress } from "kosui";
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();

  let account = $state.raw<Account>();
  const ready = signedInAccount().then((signedIn) => (account = signedIn));

  setSignedIn({
    get account() {
      return account!;
    },
  });
</script>

{#await ready}
  <CircularProgress class="m-auto" aria-label="Loading" />
{:then}
  {@render children()}
{:catch error}
  <Alert class="m-4" color="error">{error.message}</Alert>
{/await}
