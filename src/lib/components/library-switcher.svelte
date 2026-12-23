<script lang="ts">
  import { yourEnsembles } from "#lib/ensemble.js";
  import { linkTo } from "#lib/ensemble-link.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { nearby } from "#lib/nearby.svelte.js";
  import { YOUR_LIBRARY_NAME, yourLibraryId } from "#lib/your-library.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { ChevronDown, QrCode } from "@lucide/svelte";
  import { Menu, MenuDivider, MenuItem } from "kosui";
  import ShareDialog from "./share-dialog.svelte";

  const session = getEnsembleSession();

  let open = $state(false);
  let sharing = $state(false);

  // Read on opening, since joining or leaving changes them.
  const places = $derived(
    open
      ? [{ id: yourLibraryId(), name: YOUR_LIBRARY_NAME }, ...yourEnsembles()]
      : [],
  );

  function switchTo(id: string) {
    if (id === session.id) return;
    goto(resolve("/e/[ensemble]", { ensemble: id }), {
      state: { browsing: true },
    });
  }

  function share() {
    sharing = true;
    nearby.share({ name: session.name, link: linkTo(session.id) });
  }
</script>

<h2 class="flex px-1 pt-2 text-lg">
  <Menu bind:open class="max-w-[calc(100vw-1rem)]">
    {#snippet trigger(props)}
      <button
        {...props}
        type="button"
        class="flex min-w-0 items-center gap-2 rounded-full px-3 py-1 hover:bg-m3-on-surface/8 focus-visible:outline-3 focus-visible:outline-m3-secondary"
      >
        <span class="truncate">{session.name}</span>
        <ChevronDown class="shrink-0" size={20} />
      </button>
    {/snippet}
    {#each places as { id, name } (id)}
      <MenuItem checked={id === session.id} onSelect={() => switchTo(id)}>
        <span class="truncate">{name}</span>
      </MenuItem>
    {/each}
    {#if session.id !== yourLibraryId()}
      <MenuDivider />
      <MenuItem onSelect={share}>
        <QrCode size={20} />
        Share
      </MenuItem>
    {/if}
  </Menu>
</h2>

<ShareDialog what={session.name} url={linkTo(session.id)} bind:open={sharing} />
