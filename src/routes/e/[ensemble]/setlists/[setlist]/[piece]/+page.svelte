<script lang="ts">
  import { page } from "$app/state";
  import Piece from "#lib/components/piece.svelte";
  import { appearance } from "#lib/theme.svelte.js";
  import { onDestroy } from "svelte";

  onDestroy(appearance.hold());
</script>

{#key page.params.piece}
  <Piece id={page.params.piece!} setlistId={page.params.setlist!} />
{/key}
