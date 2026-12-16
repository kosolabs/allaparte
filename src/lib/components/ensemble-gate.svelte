<script lang="ts">
  import { getSignedIn } from "#lib/account.js";
  import { joinEnsemble, type Ensemble } from "#lib/ensemble.js";
  import { setEnsembleSession } from "#lib/ensemble-session.js";
  import { Library } from "#lib/library.js";
  import { Alert, CircularProgress } from "kosui";
  import { onDestroy, untrack, type Snippet } from "svelte";

  const { id, children }: { id: string; children: Snippet } = $props();

  const { account } = getSignedIn();
  let library = $state.raw<Library>();
  let joined = $state.raw<Ensemble>();
  let destroyed = false;

  const ready = untrack(() => open(id));
  onDestroy(() => {
    destroyed = true;
    library?.close();
  });

  async function open(id: string) {
    const result = await joinEnsemble(id);
    if (!result || destroyed) return;
    library = new Library(id, { local: false });
    await library.ready;
    library.members.join({ id: result.memberId, name: account.name });
    joined = result;
  }

  setEnsembleSession({
    get id() {
      return id;
    },
    get name() {
      return joined!.name;
    },
    get library() {
      return library!;
    },
    get member() {
      return { id: joined!.memberId, name: account.name };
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
  {#if joined}
    {@render children()}
  {:else}
    <Alert class="m-4" color="error">No ensemble has this link.</Alert>
  {/if}
{:catch error}
  <Alert class="m-4" color="error">{error.message}</Alert>
{/await}
