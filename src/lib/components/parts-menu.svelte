<script lang="ts">
  import {
    arrangeParts,
    CHORDS,
    FULL_SCORE,
    type Part,
    type PartsShown,
  } from "#lib/parts-shown.js";
  import {
    Button,
    Checkbox,
    List,
    ListItem,
    MenuDivider,
    Popover,
  } from "kosui";
  import { ListMusic } from "@lucide/svelte";

  interface Props {
    parts: Part[];
    shown: PartsShown;
    order: readonly string[];
  }

  let { parts, shown = $bindable(), order = $bindable() }: Props = $props();

  const id = $props.id();
  let open = $state(false);
  let anchorEl: HTMLElement | undefined = $state();

  const chosen = $derived(shown === FULL_SCORE ? [] : shown);
  const chosenParts = $derived(
    chosen.filter((chosenId) => chosenId !== CHORDS),
  );
  const rows = $derived(arrangeParts(parts, shown, order));

  /** Whether the musician may tick or untick the row. */
  function changeable({ id }: Part): boolean {
    if (id === CHORDS) return shown !== FULL_SCORE;
    return !(chosenParts.length === 1 && chosenParts[0] === id);
  }

  /** Ticking a part from the full score keeps the chords the file shows on it. */
  function toggle(part: Part) {
    arrange(
      rows.map((row) => row.id),
      chosen.includes(part.id)
        ? chosen.filter((chosenId) => chosenId !== part.id)
        : shown === FULL_SCORE && part.showsChords
          ? [CHORDS, part.id]
          : [...chosen, part.id],
    );
  }

  function reorder(from: number, to: number) {
    const ids = rows.map((part) => part.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    arrange(ids, shown);
  }

  /** Saves the list's order, and draws the parts shown in that order. */
  function arrange(ids: string[], ticked: PartsShown) {
    order = ids;
    shown =
      ticked === FULL_SCORE
        ? FULL_SCORE
        : ids.filter((partId) => ticked.includes(partId));
  }
</script>

<Button
  bind:el={anchorEl}
  icon={ListMusic}
  variant="plain"
  aria-label="Parts"
  aria-expanded={open}
  aria-controls="{id}-panel"
  onclick={() => (open = !open)}
/>
<Popover
  bind:open
  {anchorEl}
  id="{id}-panel"
  placement="bottom-end"
  role="dialog"
  aria-label="Parts"
  class="m3-menu w-72 p-0"
>
  <List class="pb-0">
    <ListItem>
      {#snippet leading()}
        <Checkbox
          id="{id}-full-score"
          checked={shown === FULL_SCORE}
          disabled={shown === FULL_SCORE}
          onchange={() =>
            arrange(
              rows.map((part) => part.id),
              FULL_SCORE,
            )}
        />
      {/snippet}
      <label for="{id}-full-score" class="block">Full score</label>
    </ListItem>
  </List>
  <MenuDivider />
  <List class="pt-0" aria-label="Parts" onReorder={reorder}>
    {#each rows as part (part.id)}
      {@const checkboxId = `${id}-${encodeURIComponent(part.id)}`}
      <ListItem reorderable>
        {#snippet leading()}
          <Checkbox
            id={checkboxId}
            checked={chosen.includes(part.id)}
            disabled={!changeable(part)}
            onchange={() => toggle(part)}
          />
        {/snippet}
        <label for={checkboxId} class="block">{part.name}</label>
      </ListItem>
    {/each}
  </List>
</Popover>
