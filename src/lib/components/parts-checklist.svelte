<script lang="ts">
  import { arrangeParts, type Part } from "#lib/parts-shown.js";
  import { Checkbox, List, ListItem } from "kosui";

  interface Props {
    entries: Part[];
    ticked: readonly string[];
    /** The list's saved order, which ticking doesn't change. */
    order: readonly string[];
    label: string;
    class?: string;
    changeable?: (entry: Part) => boolean;
    /** What's ticked after ticking the entry, if more than the entry itself. */
    tick?: (entry: Part) => readonly string[];
    /** The list's new order, and what's ticked in that order. */
    onarrange: (order: string[], ticked: string[]) => void;
  }

  const {
    entries,
    ticked,
    order,
    label,
    class: className,
    changeable = () => true,
    tick = (entry) => [...ticked, entry.id],
    onarrange,
  }: Props = $props();

  const id = $props.id();
  const rows = $derived(arrangeParts(entries, ticked, order));

  function toggle(entry: Part) {
    arrange(
      rows.map((row) => row.id),
      ticked.includes(entry.id)
        ? ticked.filter((tickedId) => tickedId !== entry.id)
        : tick(entry),
    );
  }

  function reorder(from: number, to: number) {
    const ids = rows.map((row) => row.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    arrange(ids, ticked);
  }

  function arrange(ids: string[], nowTicked: readonly string[]) {
    onarrange(
      ids,
      ids.filter((entryId) => nowTicked.includes(entryId)),
    );
  }
</script>

<List class={className} aria-label={label} onReorder={reorder}>
  {#each rows as entry (entry.id)}
    {@const checkboxId = `${id}-${encodeURIComponent(entry.id)}`}
    <ListItem reorderable>
      {#snippet leading()}
        <Checkbox
          id={checkboxId}
          checked={ticked.includes(entry.id)}
          disabled={!changeable(entry)}
          onchange={() => toggle(entry)}
        />
      {/snippet}
      <label for={checkboxId} class="block">{entry.name}</label>
    </ListItem>
  {/each}
</List>
