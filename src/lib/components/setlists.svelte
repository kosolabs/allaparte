<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { Plus } from "@lucide/svelte";
  import { Button, getDialogs } from "kosui";

  const { id: ensemble, library } = getEnsembleSession();
  const dialogs = getDialogs();

  async function create() {
    const name = await dialogs.prompt({
      icon: Plus,
      title: "New setlist",
      message: "What's it called?",
      input: { placeholder: "Name" },
      acceptText: "Create",
    });
    if (!name?.trim()) return;
    const setlist = library.setlists.create(name.trim());
    await goto(
      resolve("/e/[ensemble]/setlists/[setlist]", { ensemble, setlist }),
    );
  }
</script>

<div class="flex flex-col gap-4">
  <div class="flex justify-end">
    <Button variant="filled" icon={Plus} onclick={create}>New setlist</Button>
  </div>
  <ul class="flex flex-col gap-2">
    {#each library.setlists.all as setlist (setlist.id)}
      <li class="rounded-lg border">
        <a
          class="block p-3"
          href={resolve("/e/[ensemble]/setlists/[setlist]", {
            ensemble,
            setlist: setlist.id,
          })}
        >
          {setlist.name}
        </a>
      </li>
    {:else}
      <li>No setlists yet.</li>
    {/each}
  </ul>
</div>
