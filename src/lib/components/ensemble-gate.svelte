<script lang="ts">
  import { rememberEnsemble, storedName } from "#lib/ensemble.js";
  import { setEnsembleSession } from "#lib/ensemble-session.js";
  import { Library } from "#lib/library.js";
  import type { Member } from "#lib/members.js";
  import { yourLibraryId, yourself } from "#lib/your-library.js";
  import { UserRound } from "@lucide/svelte";
  import { Alert, CircularProgress, getDialogs } from "kosui";
  import { onDestroy, untrack, type Snippet } from "svelte";

  const { id, children }: { id: string; children: Snippet } = $props();

  const UNNAMED = "Untitled ensemble";
  const dialogs = getDialogs();
  const yours = new Library(yourLibraryId(), { local: true });
  let library = $state.raw<Library>();
  let you = $state.raw<Member>();
  let destroyed = false;

  const ready = untrack(() => open(id));
  onDestroy(() => {
    destroyed = true;
    library?.close();
    yours.close();
  });

  async function open(id: string) {
    const member = await yourself(yours, () =>
      dialogs.prompt({
        icon: UserRound,
        title: "What's your name?",
        message: "Everyone in your ensembles sees it.",
        input: { placeholder: "Name" },
        acceptText: "Join",
      }),
    );
    if (!member || destroyed) return;
    const opened = new Library(id, { local: false });
    library = opened;
    await opened.ready;
    // The name this device knows it by, if its document has none.
    const known = storedName(id);
    if (!opened.name && known) opened.name = known;
    opened.members.join(member);
    you = member;
  }

  $effect(() => {
    if (you) rememberEnsemble({ id, name: library!.name ?? UNNAMED });
  });

  // Everything in the ensemble is in your library too, and stays there.
  $effect(() => {
    if (you) for (const piece of library!.pieces) yours.link(piece);
  });

  setEnsembleSession({
    get id() {
      return id;
    },
    get name() {
      return library!.name ?? UNNAMED;
    },
    get library() {
      return library!;
    },
    get member() {
      return you!;
    },
    yours,
  });
</script>

{#await ready}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then}
  {#if you}
    {@render children()}
  {:else}
    <Alert class="m-4" color="error">
      Joining an ensemble needs your name. Open its link again to give it.
    </Alert>
  {/if}
{:catch error}
  <Alert class="m-4" color="error">{error.message}</Alert>
{/await}
