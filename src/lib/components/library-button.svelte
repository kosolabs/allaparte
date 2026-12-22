<script lang="ts">
  import { LibraryBig } from "@lucide/svelte";
  import { Button } from "kosui";

  const { onclick }: { onclick: () => void } = $props();
</script>

<Button
  icon={LibraryBig}
  aria-label="Library"
  aria-haspopup="dialog"
  variant="plain"
  {onclick}
/>
