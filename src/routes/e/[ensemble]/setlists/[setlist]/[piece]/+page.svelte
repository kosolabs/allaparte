<script lang="ts">
  import { page } from "$app/state";
  import Piece from "#lib/components/piece.svelte";
</script>

{#key page.params.piece}
  <Piece id={page.params.piece!} setlistId={page.params.setlist!} />
{/key}
