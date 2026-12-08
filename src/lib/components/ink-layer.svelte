<script lang="ts">
  import type { Rect } from "#viritura/engine";
  import {
    BRUSHES,
    type Ink,
    type InkGroup,
    type InkStroke,
  } from "#lib/ink.svelte.js";
  import type { InkPlacement } from "#lib/ink-placement.js";
  import type { Palette } from "#lib/theme.svelte.js";
  import { getStroke } from "perfect-freehand";

  interface Props {
    ink: Ink;
    placement: InkPlacement;
    page: number;
    region: Rect;
    brushes: Palette["brushes"];
    /** Other musicians' ink, when shown, each in a color of their own. */
    others?: { color: string; groups: InkGroup[] }[];
  }

  const {
    ink,
    placement,
    page,
    region,
    brushes,
    others = [],
  }: Props = $props();

  // perfect-freehand's thresholds are in absolute units, so outlines are
  // computed at a fixed size per staff space and scaled to the layout.
  const UNITS_PER_SPACE = 10;
  const ERASING = "#9ca3af80";
  // White-out in a musician's color is see-through, so the music it covers
  // still shows.
  const WHITE_OUT_OPACITY = 0.35;

  function outline({ brush, points: samples }: InkStroke) {
    const { size, thinning } = BRUSHES[brush];
    const points = samples.map(([x, y, pressure]) => [
      x * UNITS_PER_SPACE,
      y * UNITS_PER_SPACE,
      pressure,
    ]);
    const edge = getStroke(points, {
      size: size * UNITS_PER_SPACE,
      thinning,
      smoothing: 0.5,
      streamline: 0.4,
      simulatePressure: false,
    });
    if (edge.length === 0) return "";
    const curves = edge.map(([x, y], i) => {
      const [nextX, nextY] = edge[(i + 1) % edge.length];
      return `${x} ${y} ${(x + nextX) / 2} ${(y + nextY) / 2}`;
    });
    return `M ${edge[0].join(" ")} Q ${curves.join(" ")} Z`;
  }

  // The page may be drawn scaled, so screen distances are converted.
  function pagePoint(event: PointerEvent, sample = event) {
    const box = (event.currentTarget as Element).getBoundingClientRect();
    return {
      page,
      x: region.x + ((sample.clientX - box.left) * region.width) / box.width,
      y: region.y + ((sample.clientY - box.top) * region.height) / box.height,
    };
  }

  function onpointerdown(event: PointerEvent) {
    if (event.pointerType !== "pen") return;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    ink.down(placement, pagePoint(event), event.pressure, event.timeStamp);
  }

  function onpointermove(event: PointerEvent) {
    if (event.pointerType !== "pen") return;
    const samples = event.getCoalescedEvents?.() ?? [];
    for (const sample of samples.length > 0 ? samples : [event]) {
      ink.move(placement, pagePoint(event, sample), sample.pressure);
    }
  }

  function onpointerup(event: PointerEvent) {
    if (event.pointerType === "pen") ink.up(event.timeStamp);
  }

  // Safari scrolls and selects under the Apple Pencil unless its touches are
  // cancelled; fingers still scroll.
  function holdStill(element: Element) {
    const cancel = (event: Event) => {
      const touches = [...(event as TouchEvent).touches] as (Touch & {
        touchType?: string;
      })[];
      if (touches.some((touch) => touch.touchType === "stylus")) {
        event.preventDefault();
      }
    };
    element.addEventListener("touchstart", cancel, { passive: false });
    element.addEventListener("touchmove", cancel, { passive: false });
    return () => {
      element.removeEventListener("touchstart", cancel);
      element.removeEventListener("touchmove", cancel);
    };
  }
</script>

<svg
  class="absolute inset-0 size-full select-none"
  viewBox="{region.x} {region.y} {region.width} {region.height}"
  role="presentation"
  {onpointerdown}
  {onpointermove}
  {onpointerup}
  onpointercancel={onpointerup}
  {@attach holdStill}
>
  {#each others as { color, groups } (groups)}
    {@render drawn(groups, color)}
  {/each}
  {@render drawn(ink.groups)}
</svg>

{#snippet drawn(groups: InkGroup[], color?: string)}
  {#each groups as group (group)}
    {@const origin = placement.origin(group.anchor)}
    {#if origin?.page === page}
      {@const scale = placement.spatium / UNITS_PER_SPACE}
      <g transform="translate({origin.x} {origin.y}) scale({scale})">
        {#each group.strokes as stroke (stroke)}
          <path
            d={outline(stroke)}
            fill={ink.isErasing(stroke)
              ? ERASING
              : (color ?? brushes[stroke.brush])}
            fill-opacity={color && stroke.brush === "white"
              ? WHITE_OUT_OPACITY
              : undefined}
          />
        {/each}
      </g>
    {/if}
  {/each}
{/snippet}
