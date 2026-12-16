<script lang="ts" module>
  type Section = "scores" | "setlists";

  // Kept from piece to piece, so the panel opens where it was left.
  const left = $state<{ section: Section; setlistId?: string }>({
    section: "scores",
  });
</script>

<script lang="ts">
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { matches } from "#lib/search.js";
  import { afterNavigate } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { ArrowLeft, ChevronRight } from "@lucide/svelte";
  import {
    Button,
    Input,
    List,
    ListItem,
    Sheet,
    Tab,
    TabList,
    TabPanel,
    Tabs,
  } from "kosui";
  import { untrack } from "svelte";

  interface Props {
    open: boolean;
    /** The piece on screen, marked in the lists. */
    pieceId?: string;
    /** The setlist the piece on screen was opened from. */
    setlistId?: string;
  }

  let { open = $bindable(), pieceId, setlistId }: Props = $props();

  const { id: ensemble, name, library } = getEnsembleSession();
  const CURRENT = "bg-m3-secondary-container";

  let query = $state("");

  untrack(() => {
    if (setlistId) Object.assign(left, { section: "setlists", setlistId });
  });
  afterNavigate(() => (open = false));

  const pieces = $derived(
    library.pieces.filter((piece) =>
      matches(query, piece.title, piece.composer),
    ),
  );
  const setlist = $derived(
    left.setlistId ? library.setlists.get(left.setlistId) : undefined,
  );
  // Pieces are numbered in playing order; breaks aren't.
  const numbers = $derived.by(() => {
    let count = 0;
    return new Map(
      setlist?.entries
        .filter((entry) => entry.type === "piece")
        .map((entry) => [entry.id, ++count]),
    );
  });
</script>

<!-- Dimmed but not blurred, like the view sheet -->
<Sheet
  bind:open
  modal
  side="start"
  aria-label="Library"
  class="p-0 backdrop:bg-black/30 backdrop:backdrop-blur-none"
>
  <Tabs
    value={left.section}
    onChange={(value: Section) => (left.section = value)}
  >
    <div class="sticky top-0 z-10 bg-m3-surface-container-low">
      <h2 class="truncate px-4 pt-4 pb-2 text-xl">{name}</h2>
      <TabList aria-label="Library">
        <Tab value="scores">Scores</Tab>
        <Tab value="setlists">Setlists</Tab>
      </TabList>
    </div>
    <TabPanel value={left.section}>
      {#if left.section === "scores"}
        <div class="p-4 pb-2">
          <Input
            type="search"
            bind:value={query}
            placeholder="Search"
            aria-label="Search scores"
            class="w-full"
          />
        </div>
        <List>
          {#each pieces as piece (piece.id)}
            {@const current = piece.id === pieceId && !setlistId}
            <ListItem
              href={resolve("/e/[ensemble]/[piece]", {
                ensemble,
                piece: piece.id,
              })}
              supporting={piece.composer}
              aria-current={current ? "page" : undefined}
              class={current ? CURRENT : undefined}
            >
              {piece.title}
            </ListItem>
          {:else}
            <li class="p-4 text-m3-on-surface-variant">
              {query.trim() ? "No scores match." : "No scores yet."}
            </li>
          {/each}
        </List>
      {:else if setlist}
        <div class="flex items-center gap-1 p-2">
          <Button
            icon={ArrowLeft}
            variant="plain"
            aria-label="All setlists"
            onclick={() => (left.setlistId = undefined)}
          />
          <h3 class="truncate text-lg">{setlist.name}</h3>
        </div>
        <List>
          {#each setlist.entries as entry (entry.id)}
            {#if entry.type === "piece"}
              {@const current =
                entry.pieceId === pieceId && setlist.id === setlistId}
              <ListItem
                href={resolve("/e/[ensemble]/setlists/[setlist]/[piece]", {
                  ensemble,
                  setlist: setlist.id,
                  piece: entry.pieceId,
                })}
                supporting={entry.note}
                aria-current={current ? "page" : undefined}
                class={current ? CURRENT : undefined}
              >
                {#snippet leading()}
                  <span class="w-6 text-right text-sm">
                    {numbers.get(entry.id)}
                  </span>
                {/snippet}
                {library.piece(entry.pieceId)?.title}
              </ListItem>
            {:else}
              <li
                class="px-4 pt-4 pb-1 text-sm font-medium tracking-wide text-m3-on-surface-variant uppercase"
              >
                {entry.note || "Set break"}
              </li>
            {/if}
          {:else}
            <li class="p-4 text-m3-on-surface-variant">No pieces yet.</li>
          {/each}
        </List>
      {:else}
        <List>
          {#each library.setlists.all as { id, name } (id)}
            <ListItem onclick={() => (left.setlistId = id)}>
              {name}
              {#snippet trailing()}<ChevronRight />{/snippet}
            </ListItem>
          {:else}
            <li class="p-4 text-m3-on-surface-variant">No setlists yet.</li>
          {/each}
        </List>
      {/if}
    </TabPanel>
  </Tabs>
</Sheet>
