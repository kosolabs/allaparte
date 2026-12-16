<script lang="ts">
  import { CONTROL_GROUP } from "#lib/controls.js";
  import { ChevronDown } from "@lucide/svelte";

  interface Props {
    title: string;
    /** Called on tapping the title, which then opens the library. */
    onclick?: () => void;
  }

  const { title, onclick }: Props = $props();
</script>

<h1 class={[CONTROL_GROUP, "min-w-0 text-lg"]}>
  {#if onclick}
    <button
      type="button"
      aria-haspopup="dialog"
      class="flex h-full min-w-0 items-center gap-2 rounded-full ps-5 pe-4 hover:bg-m3-on-surface/8 focus-visible:outline-3 focus-visible:outline-m3-secondary"
      {onclick}
    >
      <span class="truncate">{title}</span>
      <ChevronDown class="shrink-0" size={20} />
    </button>
  {:else}
    <span class="truncate px-5">{title}</span>
  {/if}
</h1>
