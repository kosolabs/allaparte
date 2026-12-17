<script lang="ts">
  import { setEnsembleSession } from "#lib/ensemble-session.js";
  import { Library } from "#lib/library.js";
  import type { Member } from "#lib/members.js";
  import { YOUR_LIBRARY_NAME } from "#lib/your-library.js";
  import { CircularProgress } from "kosui";
  import { onDestroy, untrack, type Snippet } from "svelte";

  const { id, children }: { id: string; children: Snippet } = $props();

  const library = untrack(() => new Library(id, { local: true }));
  let you = $state.raw<Member>();
  const ready = library.ready.then(() => {
    you = { id: library.owner().id, name: "You" };
  });
  onDestroy(() => library.close());

  setEnsembleSession({
    id: untrack(() => id),
    name: YOUR_LIBRARY_NAME,
    library,
    yours: library,
    get member() {
      return you!;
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
  {@render children()}
{/await}
