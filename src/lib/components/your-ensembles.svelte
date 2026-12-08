<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { signOut, type Account } from "#lib/account.js";
  import { createEnsemble, yourEnsembles } from "#lib/ensemble.js";
  import { Plus } from "@lucide/svelte";
  import { Button, CircularProgress, getDialogs } from "kosui";

  const { account }: { account: Account } = $props();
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
    try {
      const { id } = await createEnsemble(name.trim());
      await goto(resolve("/e/[ensemble]/(library)", { ensemble: id }));
    } catch (cause) {
      await dialogs.alert({
        title: "Couldn't create it",
        message: String(cause),
      });
    }
  }
</script>

<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  <header class="flex items-center justify-between gap-2">
    <h1 class="grow text-2xl">Your ensembles</h1>
    <Button variant="filled" icon={Plus} onclick={create}>New ensemble</Button>
  </header>

  {#await ensembles}
    <CircularProgress class="m-auto" aria-label="Loading" />
  {:then ensembles}
    <ul class="flex flex-col gap-2">
      {#each ensembles as ensemble (ensemble.id)}
        <li class="rounded-lg border">
          <a
            class="block p-3"
            href={resolve("/e/[ensemble]/(library)", {
              ensemble: ensemble.id,
            })}
          >
            {ensemble.name}
          </a>
        </li>
      {:else}
        <li>Open an ensemble's link to join it, or start a new one.</li>
      {/each}
    </ul>
  {/await}

  <footer class="flex items-center gap-2 text-sm">
    Signed in as {account.name}
    <Button variant="text" onclick={signOut}>Sign out</Button>
  </footer>
</main>
