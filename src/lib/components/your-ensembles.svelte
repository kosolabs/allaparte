<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import AppMenu from "#lib/components/app-menu.svelte";
  import { createEnsemble, yourEnsembles } from "#lib/ensemble.js";
  import { yourLibraryId, YOUR_LIBRARY_NAME } from "#lib/your-library.js";
  import { Plus } from "@lucide/svelte";
  import { Button, getDialogs, TopAppBar } from "kosui";

  const dialogs = getDialogs();
  const ensembles = yourEnsembles();

  async function create() {
    const name = await dialogs.prompt({
      icon: Plus,
      title: "New ensemble",
      message: "What's it called? Everyone who opens its link joins it.",
      input: { placeholder: "Name" },
      acceptText: "Create",
    });
    if (!name?.trim()) return;
    const id = await createEnsemble(name.trim());
    await goto(resolve("/e/[ensemble]", { ensemble: id }));
  }
</script>

<TopAppBar>
  <h1 class="truncate">Your ensembles</h1>
  {#snippet trailing()}
    <Button variant="filled" icon={Plus} onclick={create}>New ensemble</Button>
    <AppMenu />
  {/snippet}
</TopAppBar>
<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  <ul class="flex flex-col gap-2">
    <li class="rounded-lg border">
      <a
        class="block p-3"
        href={resolve("/e/[ensemble]", { ensemble: yourLibraryId() })}
      >
        {YOUR_LIBRARY_NAME}
      </a>
    </li>
    {#each ensembles as ensemble (ensemble.id)}
      <li class="rounded-lg border">
        <a
          class="block p-3"
          href={resolve("/e/[ensemble]", { ensemble: ensemble.id })}
        >
          {ensemble.name}
        </a>
      </li>
    {/each}
  </ul>
  {#if ensembles.length === 0}
    <p class="text-sm text-m3-on-surface-variant">
      Open an ensemble's link to join it, or start a new one.
    </p>
  {/if}
</main>
