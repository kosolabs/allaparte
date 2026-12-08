<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import PartsChecklist from "./parts-checklist.svelte";

  const { library, member } = getEnsembleSession();
  const { members } = library;

  let preference = $state(members.preferredParts(member.id));
  const names = $derived(
    library.repertoire.map((name) => ({ id: name, name })),
  );
</script>

<p>
  Pieces you haven't chosen parts for open with the parts you tick, in this
  order.
</p>
{#if names.length > 0}
  <PartsChecklist
    class="rounded-lg border"
    label="Your parts"
    entries={names}
    ticked={preference.shown}
    order={preference.order}
    onarrange={(order, shown) => {
      members.setPreferredParts(member.id, { shown, order });
      preference = { shown, order };
    }}
  />
{:else}
  <p class="opacity-70">Import or open a piece to see its parts here.</p>
{/if}
