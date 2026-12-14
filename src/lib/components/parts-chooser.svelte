<script lang="ts">
  import {
    arrangeParts,
    CHORDS,
    FULL_SCORE,
    type Part,
    type PartsShown,
  } from "#lib/parts-shown.js";
  import { Checkbox, List, ListItem, MenuDivider } from "kosui";
  import PartsChecklist from "./parts-checklist.svelte";

  interface Props {
    parts: Part[];
    shown: PartsShown;
    order: readonly string[];
  }

  let { parts, shown = $bindable(), order = $bindable() }: Props = $props();

  const id = $props.id();

  const chosen = $derived(shown === FULL_SCORE ? [] : shown);
  const chosenParts = $derived(
    chosen.filter((chosenId) => chosenId !== CHORDS),
  );

  /** Whether the musician may tick or untick the entry. */
  function changeable({ id }: Part): boolean {
    if (id === CHORDS) return shown !== FULL_SCORE;
    return !(chosenParts.length === 1 && chosenParts[0] === id);
  }

  /** Ticking a part from the full score keeps what the file shows with it. */
  function tick(part: Part): readonly string[] {
    return shown === FULL_SCORE
      ? [...(part.comesWith ?? []), part.id]
      : [...chosen, part.id];
  }

  function showFullScore() {
    order = arrangeParts(parts, shown, order).map((part) => part.id);
    shown = FULL_SCORE;
  }
</script>

<List class="pb-0">
  <ListItem>
    {#snippet leading()}
      <Checkbox
        id="{id}-full-score"
        checked={shown === FULL_SCORE}
        disabled={shown === FULL_SCORE}
        onchange={showFullScore}
      />
    {/snippet}
    <label for="{id}-full-score" class="block">Full score</label>
  </ListItem>
</List>
<MenuDivider />
<PartsChecklist
  class="pt-0"
  label="Parts"
  entries={parts}
  ticked={chosen}
  {order}
  {changeable}
  {tick}
  onarrange={(ids, ticked) => {
    order = ids;
    shown = ticked.length > 0 ? ticked : FULL_SCORE;
  }}
/>
