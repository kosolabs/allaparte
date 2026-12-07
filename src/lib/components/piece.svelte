<script lang="ts">
  import { docSubscriber } from "#lib/doc-subscriber.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { inkRoomId, moveDeviceInk } from "#lib/ink.svelte.js";
  import { Room } from "#lib/room.js";
  import { readRemovedBars, readScore } from "#lib/score.js";
  import { Alert, CircularProgress } from "kosui";
  import { onDestroy, untrack } from "svelte";
  import ScoreView from "./score-view.svelte";

  const { id, setlistId }: { id: string; setlistId?: string } = $props();

  const { member } = getEnsembleSession();
  const room = untrack(() => new Room(id));
  const inkRoom = untrack(() => new Room(inkRoomId(id)));
  const ready = Promise.all([room.ready, inkRoom.ready]).then(() =>
    moveDeviceInk(inkRoom.doc, member.id, id),
  );
  onDestroy(() => {
    room.close();
    inkRoom.close();
  });

  const subscribe = docSubscriber(room.doc);
  const mnx = $derived.by(() => {
    subscribe();
    return readScore(room.doc);
  });
  const removedBars = $derived.by(() => {
    subscribe();
    return readRemovedBars(room.doc);
  });
</script>

{#await ready}
  <CircularProgress class="m-auto" aria-label="Loading" />
{:then}
  {#if mnx}
    <ScoreView
      {mnx}
      {removedBars}
      pieceId={id}
      inkDoc={inkRoom.doc}
      {setlistId}
    />
  {:else}
    <Alert color="error">This piece couldn't be loaded.</Alert>
  {/if}
{/await}
