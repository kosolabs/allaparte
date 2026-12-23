<script lang="ts">
  import { CONTROL_GROUP } from "#lib/controls.js";
  import type { Setlist } from "#lib/setlists.js";
  import { afterNavigate } from "$app/navigation";
  import { ChevronDown } from "@lucide/svelte";
  import { Popover } from "kosui";
  import SetlistOrder from "./setlist-order.svelte";

  interface Props {
    title: string;
    /** The setlist the piece was opened from, which tapping the title shows. */
    setlist?: Setlist;
    /** The piece's entry in that setlist. */
    entryId?: string;
    /** The setlist's note on the piece. */
    note?: string;
  }

  const { title, setlist, entryId, note }: Props = $props();

  let open = $state(false);
  let button = $state<HTMLButtonElement>();
  let popover = $state<HTMLDivElement>();

  afterNavigate(() => (open = false));

  $effect(() => {
    popover
      ?.querySelector("[aria-current]")
      ?.scrollIntoView({ block: "center" });
  });
</script>

<h1 class={[CONTROL_GROUP, "min-w-0 text-lg"]}>
  {#if setlist}
    <button
      bind:this={button}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      class="flex h-full min-w-0 items-center gap-2 rounded-full ps-5 pe-4 hover:bg-m3-on-surface/8 focus-visible:outline-3 focus-visible:outline-m3-secondary"
      onclick={() => (open = !open)}
    >
      <span class="flex min-w-0 flex-col text-start leading-tight">
        <span class="truncate">{title}</span>
        {#if note}
          <span class="truncate text-sm text-m3-primary">{note}</span>
        {/if}
      </span>
      <ChevronDown class="shrink-0" size={20} />
    </button>
  {:else}
    <span class="truncate px-5">{title}</span>
  {/if}
</h1>
{#if setlist}
  <Popover
    bind:open
    bind:el={popover}
    anchorEl={button}
    placement="bottom"
    role="dialog"
    aria-label={setlist.name}
    class="pointer-events-auto max-h-[70dvh] w-96 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-2xl bg-m3-surface-container text-m3-on-surface shadow-elevation-3"
  >
    <h2 class="truncate px-4 pt-3 text-sm text-m3-on-surface-variant">
      {setlist.name}
    </h2>
    <SetlistOrder {setlist} currentId={entryId} />
  </Popover>
{/if}
