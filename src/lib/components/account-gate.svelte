<script lang="ts">
  import {
    currentAccount,
    setSignedIn,
    signIn,
    type Account,
  } from "#lib/account.js";
  import { Alert, CircularProgress } from "kosui";
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();

  let account = $state.raw<Account>();
  const ready = currentAccount().then((current) => {
    if (current) account = current;
    else signIn();
  });

  setSignedIn({
    get account() {
      return account!;
    },
  });
</script>

{#await ready}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then}
  {#if account}
    {@render children()}
  {:else}
    <CircularProgress
      class="fixed inset-0 m-auto"
      size="lg"
      aria-label="Signing in"
    />
  {/if}
{:catch error}
  <Alert class="m-4" color="error">{error.message}</Alert>
{/await}
