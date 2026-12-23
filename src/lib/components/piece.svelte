<script lang="ts">
  import { DeviceSettings } from "#lib/device-settings.js";
  import { docSubscriber } from "#lib/doc-subscriber.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import {
    Ink,
    inkRoomId,
    moveDeviceInk,
    type MemberInk,
  } from "#lib/ink.svelte.js";
  import type { Json } from "#lib/json.js";
  import { rememberPlace } from "#lib/last-place.js";
  import { scoreFacts } from "#lib/library.js";
  import { readMetadata } from "#lib/metadata.js";
  import {
    FULL_SCORE,
    partsOf,
    preferredParts,
    type PartsShown,
  } from "#lib/parts-shown.js";
  import { readNote } from "#lib/piece-note.js";
  import { deviceCopy, isOnDevice, Room } from "#lib/room.js";
  import { prepareLayout } from "#lib/score-layout.svelte.js";
  import { readRemovedBars, readScore } from "#lib/score.js";
  import {
    entryBeside,
    piecesBeside,
    type SetlistPlace,
  } from "#lib/setlists.js";
  import { appearance, palette } from "#lib/theme.svelte.js";
  import {
    boundViewSettings,
    changeViewSetting,
    keepForPiece,
    resolveViewSettings,
    type PieceOnly,
    type ViewLevels,
  } from "#lib/view-settings.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { Alert, CircularProgress } from "kosui";
  import { onDestroy, untrack } from "svelte";
  import EnsemblesSheet from "./ensembles-sheet.svelte";
  import LibraryButton from "./library-button.svelte";
  import LibraryPanel from "./library-panel.svelte";
  import PieceNote from "./piece-note.svelte";
  import PieceTitle from "./piece-title.svelte";
  import ScoreView from "./score-view.svelte";

  interface Props {
    id: string;
    /** Where in a setlist it was opened from. */
    place?: SetlistPlace;
  }

  /** How long to leave the score alone before preparing those beside it. */
  const PREPARE_DELAY_MS = 1000;

  const { id, place }: Props = $props();

  const { id: ensembleId, library, yours, member } = getEnsembleSession();
  const { members } = library;
  // Your parts for each piece are the same in every ensemble that has it.
  const choices = yours.members;
  const rooms = untrack(() => library.roomsFor(id));
  const room = untrack(() => new Room(id, rooms));
  const inkRoom = untrack(() => new Room(inkRoomId(id), rooms));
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

  untrack(() => rememberPlace(ensembleId, { pieceId: id, setlist: place }));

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
    untrack(() => choices.partsShown(member.id, id)),
  );
  let partsOrder = $state(untrack(() => choices.partsOrder(member.id, id)));
  const preferred = untrack(() => members.preferredParts(member.id).shown);

  function saveViewLevels(levels: ViewLevels) {
    viewLevels = levels;
    deviceSettings.setLevels(id, levels);
  }

  function choose(shown: PartsShown) {
    chosenParts = shown;
    choices.setPartsShown(member.id, id, shown);
  }

  function arrange(order: readonly string[]) {
    partsOrder = order;
    choices.setPartsOrder(member.id, id, order);
  }

  const subscribe = docSubscriber(room.doc);
  const mnx = $derived.by(() => {
    if (!loaded) return undefined;
    subscribe();
    return readScore(room.doc);
  });
  const shownParts = $derived(mnx ? partsToShow(mnx, chosenParts) : FULL_SCORE);
  $effect(() => {
    if (mnx) library.record(id, scoreFacts(mnx));
  });
  const subscribeToInk = docSubscriber(inkRoom.doc);
  $effect(() => {
    if (!loaded) return;
    subscribeToInk();
    library.record(id, { hasNote: readNote(inkRoom.doc) !== "" });
  });
  const removedBars = $derived.by(() => {
    subscribe();
    return readRemovedBars(room.doc);
  });
  const title = $derived(
    library.piece(id)?.title ?? (mnx && readMetadata(mnx).title) ?? "Untitled",
  );

  const setlist = $derived(place && library.setlists.get(place.setlistId));
  const previous = $derived(
    place && setlist && entryBeside(setlist, place.entryId, -1),
  );
  const next = $derived(
    place && setlist && entryBeside(setlist, place.entryId, 1),
  );
  const beside = $derived(
    place && setlist ? piecesBeside(setlist, place.entryId) : [],
  );
  $effect(() => {
    void viewLevels;
    const pieces = beside;
    const timer = setTimeout(() => pieces.forEach(prepare), PREPARE_DELAY_MS);
    return () => clearTimeout(timer);
  });
  let browsing = $state(page.state.browsing ?? false);

  function partsToShow(score: Json, chosen: PartsShown | undefined) {
    return chosen ?? preferredParts(partsOf(score), preferred);
  }

  /** Lays out a piece that may be turned to next. */
  async function prepare(piece: string) {
    if (!isOnDevice(piece)) return;
    const score = readScore(await deviceCopy(piece));
    if (!score) return;
    await prepareLayout({
      mnx: score,
      shownParts: partsToShow(score, choices.partsShown(member.id, piece)),
      settings: resolveViewSettings(deviceSettings.levels(piece)),
    }).catch((cause) => console.warn(`Couldn't prepare ${piece}`, cause));
  }

  function entryHref(entry: string) {
    return resolve("/e/[ensemble]/setlists/[setlist]/[entry]", {
      ensemble: ensembleId,
      setlist: place!.setlistId,
      entry,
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
      {settings}
      {pieceOnly}
      bind:shownParts={() => shownParts, choose}
      bind:partsOrder={() => partsOrder, arrange}
      {ink}
      othersInk={othersInk(ink)}
      atEnd={page.state.atEnd}
      onpaststart={previous &&
        (() => goto(entryHref(previous.id), { state: { atEnd: true } }))}
      onpastend={next && (() => goto(entryHref(next.id)))}
    >
      {#snippet leading()}
        <EnsemblesSheet />
        <LibraryButton onclick={() => (browsing = true)} />
      {/snippet}
      {#snippet center()}<PieceTitle
          {title}
          {setlist}
          entryId={place?.entryId}
        />{/snippet}
      {#snippet trailing()}<PieceNote pieceId={id} />{/snippet}
    </ScoreView>
    <LibraryPanel bind:open={browsing} pieceId={id} {place} />
  {:else}
    <Alert color="error">
      {#if isOnDevice(id)}
        This piece couldn't be loaded.
      {:else}
        This piece isn't on this device yet, and it couldn't be downloaded.
        Check the connection and try again.
      {/if}
    </Alert>
  {/if}
{/await}
