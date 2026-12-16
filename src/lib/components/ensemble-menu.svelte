<script lang="ts">
  import { signOut } from "#lib/account.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import {
    ChevronDown,
    LibraryBig,
    ListChecks,
    LogOut,
    QrCode,
    Settings,
    Users,
  } from "@lucide/svelte";
  import { Button, Dialog, Menu, MenuDivider, MenuItem } from "kosui";
  import Members from "./members.svelte";
  import PreferredParts from "./preferred-parts.svelte";
  import ShareDialog from "./share-dialog.svelte";

  const { id, name } = getEnsembleSession();

  let sharing = $state(false);
  let showingMembers = $state(false);
  let choosingParts = $state(false);

  const url = $derived(
    new URL(resolve("/e/[ensemble]", { ensemble: id }), page.url.origin).href,
  );
</script>

<Menu placement="bottom-start">
  {#snippet trigger(props)}
    <button
      {...props}
      type="button"
      class="flex max-w-full items-center gap-2 rounded-full px-4 py-2 text-xl hover:bg-m3-on-surface/8 focus-visible:outline-3 focus-visible:outline-m3-secondary"
    >
      <span class="truncate">{name}</span>
      <ChevronDown class="shrink-0" size={20} />
    </button>
  {/snippet}
  <MenuItem onSelect={() => (sharing = true)}>
    <QrCode size={16} />
    Share {name}
  </MenuItem>
  <MenuItem onSelect={() => (showingMembers = true)}>
    <Users size={16} />
    Members
  </MenuItem>
  <MenuItem onSelect={() => (choosingParts = true)}>
    <ListChecks size={16} />
    Your parts
  </MenuItem>
  <MenuItem onSelect={() => goto(resolve("/"))}>
    <LibraryBig size={16} />
    Your ensembles
  </MenuItem>
  <MenuDivider />
  <MenuItem onSelect={() => goto(resolve("/settings"))}>
    <Settings size={16} />
    Settings
  </MenuItem>
  <MenuItem onSelect={signOut}>
    <LogOut size={16} />
    Sign out
  </MenuItem>
</Menu>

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
