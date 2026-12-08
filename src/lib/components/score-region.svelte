<script lang="ts">
  import type { Palette } from "#lib/theme.svelte.js";
  import type { DisplayList, Engine, Rect } from "#viritura/engine";
  import type { Snippet } from "svelte";

  interface Props {
    engine: Engine;
    layout: DisplayList;
    page: number;
    region: Rect;
    palette: Palette;
    children?: Snippet;
  }

  const { engine, layout, page, region, palette, children }: Props = $props();

  let near = $state(false);

  // Safari caps total canvas memory, so only regions near the screen get one.
  function watch(element: HTMLElement) {
    const observer = new IntersectionObserver(
      ([entry]) => (near = entry.isIntersecting),
      { rootMargin: "100%" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }

  function draw(canvas: HTMLCanvasElement) {
    const scale = devicePixelRatio;
    canvas.width = Math.round(region.width * scale);
    canvas.height = Math.round(region.height * scale);
    const context = canvas.getContext("2d")!;
    context.scale(scale, scale);
    context.translate(-region.x, -region.y);
    engine.paint(context, layout, {
      page,
      region,
      ink: palette.music,
      background: palette.page,
    });
  }
</script>

<div
  class="relative"
  style:background-color={palette.page}
  style:width="{region.width}px"
  style:height="{region.height}px"
  {@attach watch}
>
  {#if near}
    <canvas class="block size-full" {@attach draw}></canvas>
  {/if}
  {@render children?.()}
</div>
