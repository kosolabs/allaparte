<script lang="ts">
  import { setEnsembleSession } from "#lib/ensemble-session.js";
  import { Library } from "#lib/library.js";
  import {
    rememberedMember,
    rememberMember,
    type Member,
  } from "#lib/members.js";
  import { CircularProgress } from "kosui";
  import { onDestroy, untrack, type Snippet } from "svelte";
  import MemberChooser from "./member-chooser.svelte";

  const { id, children }: { id: string; children: Snippet } = $props();

  const library = untrack(() => new Library(id));
  onDestroy(() => library.close());

  let memberId = $state(untrack(() => rememberedMember(id)));
  const member = $derived(library.members.all.find((m) => m.id === memberId));

  function choose(chosen: Member) {
    rememberMember(id, chosen.id);
    memberId = chosen.id;
  }

  setEnsembleSession({
    get id() {
      return id;
    },
    library,
    get member() {
      return member!;
    },
    switchMember() {
      rememberMember(id);
      memberId = undefined;
    },
  });
</script>

{#await library.ready}
  <CircularProgress class="m-auto" aria-label="Loading" />
{:then}
  {#if member}
    {#key member.id}
      {@render children()}
    {/key}
  {:else}
    <MemberChooser members={library.members} onchoose={choose} />
  {/if}
{/await}
