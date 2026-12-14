<script lang="ts">
  import { QrCode } from "@lucide/svelte";
  import { Button } from "kosui";
  import ShareDialog from "./share-dialog.svelte";

  /** What the link opens, as in "Scan to open {what}". */
  const { what }: { what: string } = $props();

  let open = $state(false);
</script>

<Button
  icon={QrCode}
  aria-label="Share"
  variant="plain"
  onclick={() => (open = true)}
/>
<ShareDialog {what} bind:open />
