<script lang="ts">
  import { resolve } from "$app/paths";
  import AppMenu from "#lib/components/app-menu.svelte";
  import {
    leaveEnsemble,
    yourEnsembles,
    type Ensemble,
  } from "#lib/ensemble.js";
  import JoinDialog from "#lib/components/join-dialog.svelte";
  import { newEnsemble } from "#lib/ensemble-dialogs.js";
  import { yourLibraryId, YOUR_LIBRARY_NAME } from "#lib/your-library.js";
  import { LogIn, LogOut, Plus } from "@lucide/svelte";
  import { Button, getDialogs, List, ListItem, TopAppBar } from "kosui";

  const dialogs = getDialogs();
  let ensembles = $state.raw(yourEnsembles());
  let joining = $state(false);

  async function leave({ id, name }: Ensemble) {
    const confirmed = await dialogs.confirm({
      icon: LogOut,
      title: `Leave ${name}?`,
      message:
        "Its pieces stay in your library. Opening its link again joins it again.",
      acceptText: "Leave",
    });
    if (!confirmed) return;
    await leaveEnsemble(id);
    ensembles = yourEnsembles();
  }
</script>

<TopAppBar>
  <h1 class="truncate">Manage ensembles</h1>
  {#snippet trailing()}
    <Button variant="tonal" icon={LogIn} onclick={() => (joining = true)}>
      Join
    </Button>
    <Button variant="filled" icon={Plus} onclick={() => newEnsemble(dialogs)}>
      New ensemble
    </Button>
    <AppMenu />
  {/snippet}
</TopAppBar>
<JoinDialog bind:open={joining} />
<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  <List>
    <ListItem href={resolve("/e/[ensemble]", { ensemble: yourLibraryId() })}>
      {YOUR_LIBRARY_NAME}
    </ListItem>
    {#each ensembles as ensemble (ensemble.id)}
      <ListItem href={resolve("/e/[ensemble]", { ensemble: ensemble.id })}>
        {ensemble.name}
        {#snippet trailing()}
          <Button
            icon={LogOut}
            variant="plain"
            aria-label="Leave {ensemble.name}"
            onclick={() => leave(ensemble)}
          />
        {/snippet}
      </ListItem>
    {/each}
  </List>
  {#if ensembles.length === 0}
    <p class="text-sm text-m3-on-surface-variant">
      Open an ensemble's link to join it, or start a new one.
    </p>
  {/if}
</main>
