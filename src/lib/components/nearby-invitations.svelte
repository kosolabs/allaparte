<script lang="ts">
  import { yourEnsembles } from "#lib/ensemble.js";
  import { ensembleOfLink } from "#lib/ensemble-link.js";
  import { nearby } from "#lib/nearby.svelte.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { getToasts } from "kosui";

  const toasts = getToasts();
  // Ensembles are offered as they appear nearby, unless they're yours.
  let present: string[] = [];

  $effect(() => {
    const yours = yourEnsembles().map(({ id }) => id);
    const before = present;
    present = [];
    for (const { name, link } of nearby.found) {
      const ensemble = ensembleOfLink(link);
      if (!ensemble || present.includes(ensemble)) continue;
      present.push(ensemble);
      if (!before.includes(ensemble) && !yours.includes(ensemble)) {
        offer(name, ensemble);
      }
    }
  });

  async function offer(name: string, ensemble: string) {
    const message = `${name} is nearby`;
    if (await toasts.show({ message, action: "Join" })) {
      await goto(resolve("/e/[ensemble]", { ensemble }));
    }
  }
</script>
