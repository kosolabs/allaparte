<script lang="ts">
  import type { Ink } from "#lib/ink.svelte.js";
  import { GripVertical } from "@lucide/svelte";
  import InkTools from "./ink-tools.svelte";

  interface Props {
    ink: Ink;
  }

  const { ink }: Props = $props();

  const PLACE_KEY = "allaparte.inkPalette";
  const MARGIN = 16;

  // Where the palette sits in the room the window leaves it, from 0 to 1
  // across and down, so it keeps its corner when the window changes shape.
  let place = $state<{ x: number; y: number }>(
    JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") ?? { x: 0.5, y: 1 },
  );
  let windowWidth = $state(0);
  let windowHeight = $state(0);
  let width = $state(0);
  let height = $state(0);
  let grab: { x: number; y: number } | undefined;

  const room = $derived({
    x: Math.max(windowWidth - width - 2 * MARGIN, 0),
    y: Math.max(windowHeight - height - 2 * MARGIN, 0),
  });
  const left = $derived(MARGIN + place.x * room.x);
  const top = $derived(MARGIN + place.y * room.y);

  function onpointerdown(event: PointerEvent) {
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    grab = { x: event.clientX - left, y: event.clientY - top };
  }

  function onpointermove(event: PointerEvent) {
    if (!grab) return;
    place = {
      x: fraction(event.clientX - grab.x - MARGIN, room.x),
      y: fraction(event.clientY - grab.y - MARGIN, room.y),
    };
  }

  function fraction(offset: number, room: number) {
    return room > 0 ? Math.min(Math.max(offset / room, 0), 1) : 0;
  }

  function onpointerup() {
    if (!grab) return;
    grab = undefined;
    localStorage.setItem(PLACE_KEY, JSON.stringify(place));
  }
</script>

<svelte:window bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

<div
  role="toolbar"
  aria-label="Ink"
  class="fixed z-10 flex items-center gap-1 rounded-full bg-m3-surface-container p-1 shadow-md shadow-m3-shadow/20"
  style:left="{left}px"
  style:top="{top}px"
  bind:clientWidth={width}
  bind:clientHeight={height}
>
  <div
    class="cursor-grab touch-none p-1 text-m3-on-surface-variant"
    aria-hidden="true"
    {onpointerdown}
    {onpointermove}
    {onpointerup}
    onpointercancel={onpointerup}
  >
    <GripVertical size={20} />
  </div>
  <InkTools {ink} />
</div>
