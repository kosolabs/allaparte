<script lang="ts">
  import { page } from "$app/state";
  import Setlist from "#lib/components/setlist.svelte";
</script>

{#key page.params.setlist}
  <Setlist id={page.params.setlist!} />
{/key}
