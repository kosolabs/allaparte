<script lang="ts">
  import type { DisplayList, Engine, Rect } from "#viritura/engine";
  import type { Snippet } from "svelte";

  interface Props {
    engine: Engine;
    layout: DisplayList;
    page: number;
    region: Rect;
    children?: Snippet;
  }

  const { engine, layout, page, region, children }: Props = $props();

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
    engine.paint(context, layout, { page, region, background: "#fff" });
  }
</script>

<div
  class="relative bg-white"
  style:width="{region.width}px"
  style:height="{region.height}px"
  {@attach watch}
>
  {#if near}
    <canvas class="block size-full" {@attach draw}></canvas>
  {/if}
  {@render children?.()}
</div>
