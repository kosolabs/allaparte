<script lang="ts">
  import { page } from "$app/state";
  import { Check, Copy, QrCode, Share } from "@lucide/svelte";
  import { Button, Dialog } from "kosui";
  import { encode } from "uqr";

  /** What the link opens, as in "Scan to open {what}". */
  const { what }: { what: string } = $props();

  let open = $state(false);
  let copied = $state(false);

  const url = $derived(page.url.href);
  const qr = $derived(encode(url, { border: 2 }));
  // One path of unit squares, one per dark module.
  const modules = $derived(
    qr.data
      .flatMap((row, y) =>
        row.map((dark, x) => (dark ? `M${x},${y}h1v1h-1z` : "")),
      )
      .join(""),
  );

  async function copy() {
    await navigator.clipboard.writeText(url);
    copied = true;
  }

  function show() {
    copied = false;
    open = true;
  }
</script>

<Button icon={QrCode} aria-label="Share" variant="plain" onclick={show} />
<Dialog bind:open icon={QrCode} title="Share {what}">
  <div class="flex flex-col items-center gap-3">
    <p>
      Scan to open {what}. Whoever opens it joins the ensemble.
    </p>
    <!-- Dark on light whatever the theme, which every scanner reads. -->
    <svg
      class="size-64"
      viewBox="0 0 {qr.size} {qr.size}"
      shape-rendering="crispEdges"
      role="img"
      aria-label="QR code for {url}"
    >
      <rect width={qr.size} height={qr.size} fill="white" />
      <path d={modules} fill="black" />
    </svg>
    <p class="max-w-full truncate select-all">{url}</p>
  </div>
  {#snippet actions(select)}
    {#if "share" in navigator}
      <Button
        variant="plain"
        icon={Share}
        onclick={() => navigator.share({ title: what, url })}
      >
        Share…
      </Button>
    {/if}
    <Button variant="plain" icon={copied ? Check : Copy} onclick={copy}>
      {copied ? "Copied" : "Copy link"}
    </Button>
    <Button variant="filled" onclick={() => select(undefined)}>Done</Button>
  {/snippet}
</Dialog>
