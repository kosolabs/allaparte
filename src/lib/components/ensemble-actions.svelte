<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { joinEnsemble, newEnsemble } from "#lib/ensemble-dialogs.js";
  import {
    ListChecks,
    LogIn,
    Plus,
    QrCode,
    Settings,
    SquarePen,
    Users,
  } from "@lucide/svelte";
  import { Action, Button, Dialog, getDialogs } from "kosui";
  import Members from "./members.svelte";
  import PreferredParts from "./preferred-parts.svelte";
  import ShareDialog from "./share-dialog.svelte";

  const { id, name, library } = getEnsembleSession();
  const { local } = library.rooms;
  const dialogs = getDialogs();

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
      id: "ensembles.join",
      category: "Ensembles",
      name: "Join ensemble",
      icon: LogIn,
      callback: () => joinEnsemble(dialogs),
    }),
    new Action({
      id: "ensembles.new",
      category: "Ensembles",
      name: "New ensemble",
      icon: Plus,
      callback: () => newEnsemble(dialogs),
    }),
    new Action({
      id: "ensembles.manage",
      category: "Ensembles",
      name: "Manage ensembles",
      icon: SquarePen,
      callback: () => goto(resolve("/ensembles")),
    }),
    new Action({
      id: "settings",
      category: "Settings",
      name: "Settings",
      icon: Settings,
      callback: () => goto(resolve("/settings")),
    }),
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
