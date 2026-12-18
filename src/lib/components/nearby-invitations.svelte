<script lang="ts">
  import { yourEnsembles } from "#lib/ensemble.js";
  import { ensembleOfLink } from "#lib/ensemble-link.js";
  import { nearby } from "#lib/nearby.svelte.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { getToasts } from "kosui";

  const toasts = getToasts();
  // Each ensemble is offered once while the app runs.
  const offered: string[] = [];
  let visible = $state(!document.hidden);

  $effect(() => {
    if (visible) return nearby.browse();
  });

  $effect(() => {
    const yours = new Set(yourEnsembles().map(({ id }) => id));
    for (const { name, link } of nearby.found) {
      const ensemble = ensembleOfLink(link);
      if (!ensemble || yours.has(ensemble) || offered.includes(ensemble))
        continue;
      offered.push(ensemble);
      offer(name, ensemble);
    }
  });

  async function offer(name: string, ensemble: string) {
    const message = `${name} is nearby`;
    if (await toasts.show({ message, action: "Join" })) {
      await goto(resolve("/e/[ensemble]", { ensemble }));
    }
  }
</script>

<svelte:document onvisibilitychange={() => (visible = !document.hidden)} />
