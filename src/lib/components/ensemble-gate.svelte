<script lang="ts">
  import { rememberEnsemble, storedName } from "#lib/ensemble.js";
  import { setEnsembleSession } from "#lib/ensemble-session.js";
  import { Library } from "#lib/library.js";
  import type { Member } from "#lib/members.js";
  import {
    renameYourself,
    yourLibraryId,
    yourself,
  } from "#lib/your-library.js";
  import { Alert, CircularProgress, getDialogs, getToasts } from "kosui";
  import { onDestroy, untrack, type Snippet } from "svelte";

  const { id, children }: { id: string; children: Snippet } = $props();

  const UNNAMED = "Untitled ensemble";
  const dialogs = getDialogs();
  const toasts = getToasts();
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
    const member = await yourself(yours);
    if (destroyed) return;
    const opened = new Library(id, { local: false });
    library = opened;
    await opened.ready;
    // The name this device knows it by, if its document has none.
    const known = storedName(id);
    if (!opened.name && known) opened.name = known;
    const joining = !opened.members.all.some(({ id }) => id === member.id);
    opened.members.join(member);
    you = member;
    if (joining) introduce(opened, member);
  }

  async function introduce(opened: Library, member: Member) {
    const ensemble = opened.name ?? UNNAMED;
    const message = `You're ${member.name} in ${ensemble}`;
    if (!(await toasts.show({ message, action: "Change" }))) return;
    const name = await renameYourself(dialogs, yours);
    if (name) opened.members.join({ id: member.id, name });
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
  {@render children()}
{:catch error}
  <Alert class="m-4" color="error">{error.message}</Alert>
{/await}
