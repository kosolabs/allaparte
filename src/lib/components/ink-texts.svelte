<script lang="ts">
  import type { Rect } from "#viritura/engine";
  import type { InkPlacement } from "#lib/ink-placement.js";
  import type { Ink, InkGroup } from "#lib/ink.svelte.js";
  import type { Palette } from "#lib/theme.svelte.js";
  import { flushSync, onDestroy, type Snippet } from "svelte";

  interface Props {
    ink: Ink;
    placement: InkPlacement;
    page: number;
    region: Rect;
    inkColor: Palette["ink"];
    others: { color: string; groups: InkGroup[] }[];
  }

  const { ink, placement, page, region, inkColor, others }: Props = $props();

  // Safari zooms in on a field with smaller type than this, so text is set at
  // this size and scaled to the staff.
  const FONT_SIZE = 16;
  const LINE_HEIGHT = 20;
  /** Type size in staff spaces. */
  const TEXT_SIZE = 2.2;
  /** How far text is dragged, in pixels, before it's a move and not a tap. */
  const DRAG_DISTANCE = 5;

  interface Drag {
    group: InkGroup;
    startX: number;
    startY: number;
    /** From the pointer to where the text is. */
    offsetX: number;
    offsetY: number;
    x: number;
    y: number;
    moved: boolean;
  }

  let layer = $state<HTMLElement>();
  let field = $state<HTMLElement>();
  let drag = $state<Drag>();
  let wasDragged = false;
  let wasTyping = false;
  /** The text being typed in this region, as a page can span several. */
  let typedHere = $state.raw<InkGroup>();

  const scale = $derived((placement.spatium * TEXT_SIZE) / FONT_SIZE);
  const writing = $derived(ink.tool === "text");
  const draft = $derived(
    ink.draft && ink.draft.group === typedHere ? ink.draft : undefined,
  );

  onDestroy(() => {
    if (draft) ink.finishText();
  });

  function position({ anchor, text }: InkGroup) {
    const origin = placement.origin(anchor);
    if (!text || origin?.page !== page) return;
    return {
      x: origin.x + text.x * placement.spatium - region.x,
      y: origin.y + text.y * placement.spatium - region.y,
    };
  }

  function shownAt(group: InkGroup) {
    return drag?.moved && drag.group === group ? drag : position(group);
  }

  function pagePoint({ x, y }: { x: number; y: number }) {
    return { page, x: region.x + x, y: region.y + y };
  }

  // Focusing within the tap is what lets iOS bring up its keyboard.
  function type(group: InkGroup | undefined) {
    if (!group) return;
    typedHere = group;
    ink.startText(group);
    flushSync();
    if (!field) return;
    field.focus();
    getSelection()?.selectAllChildren(field);
    getSelection()?.collapseToEnd();
  }

  // Pressing outside the field ends the typing before the click arrives.
  function onpointerdowncapture() {
    wasTyping = ink.draft !== undefined;
  }

  function placeText(event: MouseEvent) {
    if (wasTyping) {
      ink.finishText();
      return;
    }
    const box = layer!.getBoundingClientRect();
    const at = { x: event.clientX - box.left, y: event.clientY - box.top };
    type(ink.newText(placement, pagePoint(at)));
  }

  function editText(group: InkGroup) {
    if (wasDragged) {
      wasDragged = false;
      return;
    }
    if (wasTyping) ink.finishText();
    else type(group);
  }

  function press(event: PointerEvent, group: InkGroup) {
    const element = event.currentTarget as HTMLElement;
    element.setPointerCapture(event.pointerId);
    wasDragged = false;
    const box = layer!.getBoundingClientRect();
    const shown = element.getBoundingClientRect();
    const x = shown.left - box.left;
    const y = shown.top - box.top + (LINE_HEIGHT * scale) / 2;
    drag = {
      group,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: x - event.clientX,
      offsetY: y - event.clientY,
      x,
      y,
      moved: false,
    };
  }

  function move({ clientX, clientY }: PointerEvent) {
    if (!drag) return;
    drag.moved ||=
      Math.hypot(clientX - drag.startX, clientY - drag.startY) > DRAG_DISTANCE;
    drag.x = clientX + drag.offsetX;
    drag.y = clientY + drag.offsetY;
  }

  function drop() {
    if (drag?.moved) {
      wasDragged = true;
      ink.moveText(placement, drag.group, pagePoint(drag));
    }
    drag = undefined;
  }

  // Keys typed here would otherwise turn pages.
  function onkeydown(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key === "Escape") ink.finishText();
  }
</script>

<svelte:window {onpointerdowncapture} />

<div
  bind:this={layer}
  class={[
    "pointer-events-none absolute inset-0",
    draft ? "z-10" : "overflow-hidden",
  ]}
>
  {#if writing}
    <div
      class="pointer-events-auto absolute inset-0 cursor-text"
      role="presentation"
      onclick={placeText}
    ></div>
  {/if}
  {#each others as { color, groups } (groups)}
    {#each groups as group (group)}
      {@const at = position(group)}
      {#if at}
        {#snippet text()}<span class="max-w-full shrink-0"
            >{group.text!.value}</span
          >{/snippet}
        {@render row(at, color, text)}
      {/if}
    {/each}
  {/each}
  {#each ink.groups as group (group)}
    {@const at = shownAt(group)}
    {#if at && group !== ink.draft?.group}
      {#snippet text()}<button
          type="button"
          disabled={!writing}
          class={[
            "max-w-full shrink-0 text-start whitespace-pre-wrap select-none",
            writing &&
              "pointer-events-auto cursor-grab touch-none rounded-sm outline-1 outline-offset-2 outline-current/40 outline-dashed",
            ink.isErasing(group.text!) && "opacity-40",
          ]}
          onpointerdown={(event) => press(event, group)}
          onpointermove={move}
          onpointerup={drop}
          onpointercancel={() => (drag = undefined)}
          onclick={() => editText(group)}>{group.text!.value}</button
        >{/snippet}
      {@render row(at, inkColor, text)}
    {/if}
  {/each}
  {#if draft}
    {@const at = position(draft.group)}
    {#if at}
      {#snippet text()}<div
          bind:this={field}
          bind:innerText={() => draft.value, (value) => (draft.value = value)}
          contenteditable="plaintext-only"
          role="textbox"
          tabindex="0"
          aria-label="Text"
          aria-multiline="true"
          class="pointer-events-auto max-w-full min-w-4 shrink-0 rounded-sm outline-2 outline-offset-2 outline-current"
          {onkeydown}
          onblur={() => ink.finishText()}
        ></div>{/snippet}
      {@render row(at, inkColor, text)}
    {/if}
  {/if}
</div>

<!-- The space before the text gives way when the text would pass the edge -->
{#snippet row(at: { x: number; y: number }, color: string, text: Snippet)}
  <div
    class="absolute top-0 left-0 flex origin-top-left whitespace-pre-wrap"
    style:color
    style:font-size="{FONT_SIZE}px"
    style:line-height="{LINE_HEIGHT}px"
    style:width="{region.width / scale}px"
    style:transform="translateY({at.y - (LINE_HEIGHT * scale) / 2}px) scale({scale})"
  >
    <div class="min-w-0" style:width="{Math.max(0, at.x / scale)}px"></div>
    {@render text()}
  </div>
{/snippet}
