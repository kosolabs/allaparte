<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import type { Account } from "#lib/account.js";
  import AccountMenu from "#lib/components/account-menu.svelte";
  import {
    createEnsemble,
    yourEnsembles,
    type Ensemble,
  } from "#lib/ensemble.js";
  import { yourLibraryId, YOUR_LIBRARY_NAME } from "#lib/your-library.js";
  import { Plus } from "@lucide/svelte";
  import { Button, CircularProgress, getDialogs, TopAppBar } from "kosui";
  import { untrack } from "svelte";

  const { account }: { account: Account | undefined } = $props();
  const dialogs = getDialogs();
  const ensembles: Promise<Ensemble[]> = untrack(() =>
    account?.invited ? yourEnsembles() : Promise.resolve([]),
  );

  async function create() {
    const name = await dialogs.prompt({
      icon: Plus,
      title: "New ensemble",
      message: "What's it called? Everyone who opens its link joins it.",
      input: { placeholder: "Name" },
      acceptText: "Create",
    });
    if (!name?.trim()) return;
    try {
      const { id } = await createEnsemble(name.trim());
      await goto(resolve("/e/[ensemble]", { ensemble: id }));
    } catch (cause) {
      await dialogs.alert({
        title: "Couldn't create it",
        message: String(cause),
      });
    }
  }
</script>

<TopAppBar>
  <h1 class="truncate">Your ensembles</h1>
  {#snippet trailing()}
    {#if account?.invited}
      <Button variant="filled" icon={Plus} onclick={create}>New ensemble</Button
      >
    {/if}
    <AccountMenu {account} />
  {/snippet}
</TopAppBar>
<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  {#await ensembles}
    <CircularProgress class="m-auto" aria-label="Loading" />
  {:then ensembles}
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
            href={resolve("/e/[ensemble]", {
              ensemble: ensemble.id,
            })}
          >
            {ensemble.name}
          </a>
        </li>
      {/each}
    </ul>
    <p class="text-sm text-m3-on-surface-variant">
      {#if !account}
        Your library stays on this device. Sign in to see your ensembles.
      {:else if !account.invited}
        You're signed in as {account.email}, which hasn't been invited to start
        an ensemble. If your ensemble sent you its link, open it to join.
      {:else if ensembles.length === 0}
        Open an ensemble's link to join it, or start a new one.
      {/if}
    </p>
  {/await}
</main>
