<script lang="ts">
  import { signOut } from "#lib/account.js";
  import { getCommands } from "#lib/commands.svelte.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import {
    LibraryBig,
    ListChecks,
    LogOut,
    QrCode,
    Settings,
    Users,
  } from "@lucide/svelte";
  import { Action, Button, Dialog } from "kosui";
  import Members from "./members.svelte";
  import PreferredParts from "./preferred-parts.svelte";
  import ShareDialog from "./share-dialog.svelte";

  const { id, name, library } = getEnsembleSession();
  const { local } = library.rooms;

  let sharing = $state(false);
  let showingMembers = $state(false);
  let choosingParts = $state(false);

  const url = $derived(
    new URL(resolve("/e/[ensemble]", { ensemble: id }), page.url.origin).href,
  );

  getCommands().offer(() => [
    ...(local
      ? []
      : [
          new Action({
            id: "ensemble.share",
            category: "Ensemble",
            name: `Share ${name}`,
            icon: QrCode,
            callback: () => (sharing = true),
          }),
          new Action({
            id: "ensemble.members",
            category: "Ensemble",
            name: "Members",
            icon: Users,
            callback: () => (showingMembers = true),
          }),
        ]),
    new Action({
      id: "ensemble.parts",
      category: "Ensemble",
      name: "Your parts",
      icon: ListChecks,
      callback: () => (choosingParts = true),
    }),
    new Action({
      id: "ensemble.all",
      category: "Ensemble",
      name: "Your ensembles",
      icon: LibraryBig,
      callback: () => goto(resolve("/ensembles")),
    }),
    new Action({
      id: "account.settings",
      category: "Account",
      name: "Settings",
      icon: Settings,
      callback: () => goto(resolve("/settings")),
    }),
    ...(local
      ? []
      : [
          new Action({
            id: "account.sign-out",
            category: "Account",
            name: "Sign out",
            icon: LogOut,
            callback: signOut,
          }),
        ]),
  ]);
</script>

<ShareDialog what={name} {url} bind:open={sharing} />
<Dialog bind:open={showingMembers} icon={Users} title="Members">
  <Members />
  {#snippet actions(select)}
    <Button variant="filled" onclick={() => select(undefined)}>Done</Button>
  {/snippet}
</Dialog>
<Dialog bind:open={choosingParts} icon={ListChecks} title="Your parts">
  <div class="flex flex-col gap-4"><PreferredParts /></div>
  {#snippet actions(select)}
    <Button variant="filled" onclick={() => select(undefined)}>Done</Button>
  {/snippet}
</Dialog>
