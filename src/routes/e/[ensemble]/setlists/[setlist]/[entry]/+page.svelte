<script lang="ts">
  import { page } from "$app/state";
  import SetlistPage from "#lib/components/setlist-page.svelte";
  import { appearance } from "#lib/theme.svelte.js";
  import { onDestroy } from "svelte";

  onDestroy(appearance.hold());
</script>

{#key page.params.entry}
  <SetlistPage
    place={{ setlistId: page.params.setlist!, entryId: page.params.entry! }}
  />
{/key}
