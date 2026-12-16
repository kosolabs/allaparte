<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { Search } from "@lucide/svelte";
  import { Button } from "kosui";

  const commands = getCommands();
</script>

<Button
  icon={Search}
  aria-label="Search"
  aria-keyshortcuts="Meta+K"
  variant="plain"
  onclick={() => (commands.searching = true)}
/>
