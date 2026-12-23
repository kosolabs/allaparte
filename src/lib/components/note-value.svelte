<script lang="ts">
  import type { Tempo } from "#lib/opening.js";

  /** Draws a note value in the middle of text, at the text's size. */
  const { value }: { value: Tempo["value"] } = $props();

  const FLAGS: Record<string, number> = { eighth: 1, "16th": 2, "32nd": 3 };

  const flags = $derived(FLAGS[value.base] ?? 0);
  const hollow = $derived(["breve", "whole", "half"].includes(value.base));
  const stemmed = $derived(!["breve", "whole"].includes(value.base));
  const dots = $derived(value.dots ?? 0);
  const noteWidth = $derived(flags ? 14 : 10);
</script>

<svg
  viewBox="0 0 {noteWidth + 5 * dots} 20"
  class="inline h-[1.1em] w-auto align-[-0.1em]"
  fill="none"
  stroke="currentColor"
  role="img"
  aria-label="{'dotted '.repeat(dots)}{value.base} note"
>
  <ellipse
    cx="5"
    cy="16.5"
    rx="3.6"
    ry="2.5"
    transform="rotate(-20 5 16.5)"
    fill={hollow ? "none" : "currentColor"}
    stroke-width="1.4"
  />
  {#if stemmed}<path d="M8.8 15.5V1" stroke-width="1.3" />{/if}
  {#each { length: flags }, flag (flag)}
    <path d="M8.8 {1 + 4 * flag}c0 3.5 5 3.5 3.4 8.5" stroke-width="1.5" />
  {/each}
  {#each { length: dots }, dot (dot)}
    <circle
      cx={noteWidth + 3 + 5 * dot}
      cy="16"
      r="1.2"
      fill="currentColor"
      stroke="none"
    />
  {/each}
</svg>
