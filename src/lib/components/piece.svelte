<script lang="ts">
  import { getSignedIn } from "#lib/account.js";
  import { DeviceSettings } from "#lib/device-settings.js";
  import { docSubscriber } from "#lib/doc-subscriber.js";
  import { editorUrl } from "#lib/editor.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import {
    Ink,
    inkRoomId,
    moveDeviceInk,
    type MemberInk,
  } from "#lib/ink.svelte.js";
  import { readMetadata } from "#lib/metadata.js";
  import {
    FULL_SCORE,
    partsOf,
    preferredParts,
    type PartsShown,
  } from "#lib/parts-shown.js";
  import { Room } from "#lib/room.js";
  import { readRemovedBars, readScore } from "#lib/score.js";
  import { neighbors } from "#lib/setlists.js";
  import { appearance, palette } from "#lib/theme.svelte.js";
  import {
    boundViewSettings,
    changeViewSetting,
    keepForPiece,
    type PieceOnly,
    type ViewLevels,
  } from "#lib/view-settings.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import {
    ArrowLeft,
    ExternalLink,
    QrCode,
    SkipBack,
    SkipForward,
  } from "@lucide/svelte";
  import { Alert, Button, CircularProgress, MenuItem } from "kosui";
  import { onDestroy, untrack } from "svelte";
  import ScoreView from "./score-view.svelte";
  import ShareDialog from "./share-dialog.svelte";

  const { id, setlistId }: { id: string; setlistId?: string } = $props();

  const { account } = getSignedIn();
  const { id: ensembleId, library, member } = getEnsembleSession();
  const { members } = library;
  const room = untrack(() => new Room(id));
  const inkRoom = untrack(() => new Room(inkRoomId(id)));
  let loaded = $state(false);
  const ready = Promise.all([room.ready, inkRoom.ready]).then(() => {
    moveDeviceInk(inkRoom.doc, member.id, id);
    loaded = true;
    return new Ink(inkRoom.doc, member.id);
  });
  onDestroy(() => {
    room.close();
    inkRoom.close();
  });

  const deviceSettings = new DeviceSettings(localStorage);
  let viewLevels = $state(untrack(() => deviceSettings.levels(id)));
  const settings = boundViewSettings(
    () => viewLevels,
    (key, value) => saveViewLevels(changeViewSetting(viewLevels, key, value)),
  );
  const pieceOnly: PieceOnly = {
    has: (key) => key in viewLevels.piece,
    set: (key, on) => saveViewLevels(keepForPiece(viewLevels, key, on)),
  };
  let chosenParts = $state<PartsShown | undefined>(
    untrack(() => members.partsShown(member.id, id)),
  );
  let partsOrder = $state(untrack(() => members.partsOrder(member.id, id)));
  const preferred = untrack(() => members.preferredParts(member.id).shown);

  function saveViewLevels(levels: ViewLevels) {
    viewLevels = levels;
    deviceSettings.setLevels(id, levels);
  }

  function choose(shown: PartsShown) {
    chosenParts = shown;
    members.setPartsShown(member.id, id, shown);
  }

  function arrange(order: readonly string[]) {
    partsOrder = order;
    members.setPartsOrder(member.id, id, order);
  }

  const subscribe = docSubscriber(room.doc);
  const mnx = $derived.by(() => {
    if (!loaded) return undefined;
    subscribe();
    return readScore(room.doc);
  });
  const shownParts = $derived(
    chosenParts ?? (mnx ? preferredParts(partsOf(mnx), preferred) : FULL_SCORE),
  );
  $effect(() => {
    if (mnx) library.recordParts(id, mnx);
  });
  const removedBars = $derived.by(() => {
    subscribe();
    return readRemovedBars(room.doc);
  });
  const title = $derived(
    library.piece(id)?.title ?? (mnx && readMetadata(mnx).title) ?? "Untitled",
  );

  const setlist = $derived(
    setlistId ? library.setlists.get(setlistId) : undefined,
  );
  const { previous, next } = $derived(setlist ? neighbors(setlist, id) : {});
  let sharing = $state(false);

  function pieceHref(piece: string) {
    return resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
      ensemble: ensembleId,
      setlist: setlistId!,
      piece,
    });
  }

  // The other musicians with ink on the piece, in name order.
  function othersInk(ink: Ink): MemberInk[] {
    if (!settings.everyonesInk) return [];
    const { others } = ink;
    const colors = palette(appearance.dark).members;
    return members.all
      .filter(({ id }) => id in others)
      .map(({ id, name }, index) => ({
        id,
        name,
        color: colors[index % colors.length],
        groups: others[id],
      }));
  }
</script>

{#await ready}
  <CircularProgress
    class="fixed inset-0 m-auto"
    size="lg"
    aria-label="Loading"
  />
{:then ink}
  {#if mnx}
    <ScoreView
      {mnx}
      {removedBars}
      {title}
      {account}
      {settings}
      {pieceOnly}
      bind:shownParts={() => shownParts, choose}
      bind:partsOrder={() => partsOrder, arrange}
      {ink}
      othersInk={othersInk(ink)}
      onpastend={next && (() => goto(pieceHref(next.pieceId)))}
    >
      {#snippet start()}
        {#if setlist}
          <Button
            href={resolve("/e/[ensemble]/setlists/[setlist]", {
              ensemble: ensembleId,
              setlist: setlist.id,
            })}
            icon={ArrowLeft}
            aria-label="Back to {setlist.name}"
            variant="plain"
          />
        {:else}
          <Button
            href={resolve("/e/[ensemble]/(library)", { ensemble: ensembleId })}
            icon={ArrowLeft}
            aria-label="All pieces"
            variant="plain"
          />
        {/if}
      {/snippet}
      {#snippet end()}
        {#if setlist}
          <Button
            href={previous && pieceHref(previous.pieceId)}
            disabled={!previous}
            icon={SkipBack}
            aria-label="Previous piece"
            variant="plain"
          />
          <Button
            href={next && pieceHref(next.pieceId)}
            disabled={!next}
            icon={SkipForward}
            aria-label="Next piece"
            variant="plain"
          />
        {/if}
      {/snippet}
      {#snippet actions()}
        <MenuItem onSelect={() => (sharing = true)}>
          <QrCode size={16} />
          Share
        </MenuItem>
        <MenuItem onSelect={() => window.open(editorUrl(id), "_blank")}>
          <ExternalLink size={16} />
          Edit in Viritura
        </MenuItem>
      {/snippet}
    </ScoreView>
    <ShareDialog what={title} bind:open={sharing} />
  {:else}
    <Alert color="error">This piece couldn't be loaded.</Alert>
  {/if}
{/await}
