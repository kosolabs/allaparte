<script lang="ts">
  import { CONTROL_GROUP } from "#lib/controls.js";
  import {
    leaveEnsemble,
    yourEnsembles,
    type Ensemble,
  } from "#lib/ensemble.js";
  import { newEnsemble } from "#lib/ensemble-dialogs.js";
  import { ensembleOfLink } from "#lib/ensemble-link.js";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { nearby } from "#lib/nearby.svelte.js";
  import {
    renameYourself,
    YOUR_LIBRARY_NAME,
    yourLibraryId,
    yourself,
  } from "#lib/your-library.js";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import {
    EllipsisVertical,
    ListChecks,
    LogIn,
    LogOut,
    Pencil,
    Plus,
    QrCode,
    Radio,
    Settings,
    Users,
    UsersRound,
  } from "@lucide/svelte";
  import {
    Button,
    Dialog,
    getDialogs,
    List,
    ListItem,
    Menu,
    MenuItem,
    Sheet,
  } from "kosui";
  import Members from "./members.svelte";
  import PreferredParts from "./preferred-parts.svelte";
  import ShareDialog from "./share-dialog.svelte";

  /** Orange, as iOS marks a microphone in use. */
  const SHARING = "text-orange-500";

  const { id: current, library, yours, member } = getEnsembleSession();
  const dialogs = getDialogs();

  let open = $state(false);
  let ensembles = $state.raw<Ensemble[]>([]);
  let yourName = $state<string>();
  /** The ensemble whose link and QR code are on screen. */
  let showing = $state.raw<Ensemble>();
  let showingMembers = $state(false);
  let choosingParts = $state(false);

  const nearbyToJoin = $derived(
    unique(nearby.found).filter(
      ({ link }) => !ensembles.some(({ id }) => id === ensembleOfLink(link)),
    ),
  );

  // Read on opening, since joining or leaving changes them.
  $effect(() => {
    if (!open) return;
    ensembles = yourEnsembles();
    yourself(yours).then(({ name }) => (yourName = name));
    return nearby.available ? nearby.browse() : undefined;
  });

  afterNavigate(() => (open = false));

  function linkTo(id: string) {
    return new URL(resolve("/e/[ensemble]", { ensemble: id }), location.origin)
      .href;
  }

  function sharingNearby({ id }: Ensemble) {
    return nearby.sharing?.link === linkTo(id);
  }

  function shareNearby(ensemble: Ensemble, on: boolean) {
    nearby.share(
      on ? { name: ensemble.name, link: linkTo(ensemble.id) } : undefined,
    );
  }

  function share(ensemble: Ensemble) {
    showing = ensemble;
    shareNearby(ensemble, true);
  }

  function unique<T extends { link: string }>(found: T[]): T[] {
    return found.filter(
      (one, index) =>
        found.findIndex(({ link }) => link === one.link) === index,
    );
  }

  async function rename() {
    const name = await renameYourself(dialogs, yours);
    if (!name) return;
    yourName = name;
    if (!library.rooms.local) library.members.join({ id: member.id, name });
  }

  async function leave(ensemble: Ensemble) {
    const confirmed = await dialogs.confirm({
      icon: LogOut,
      title: `Leave ${ensemble.name}?`,
      message:
        "Its pieces stay in your library. Opening its link again joins it again.",
      acceptText: "Leave",
    });
    if (!confirmed) return;
    if (sharingNearby(ensemble)) shareNearby(ensemble, false);
    if (ensemble.id === current) {
      await leaveEnsemble(yours, current, library);
      await goto(resolve("/"));
    } else {
      await leaveEnsemble(yours, ensemble.id);
      ensembles = yourEnsembles();
    }
  }

  async function joinByLink() {
    const link = await dialogs.prompt({
      icon: LogIn,
      title: "Join ensemble",
      message: "Paste the link someone in the ensemble shared.",
      input: { placeholder: "Link" },
      acceptText: "Join",
    });
    if (!link?.trim()) return;
    const ensemble = ensembleOfLink(link);
    if (ensemble) await goto(resolve("/e/[ensemble]", { ensemble }));
    else
      await dialogs.alert({
        title: "That isn't an ensemble's link",
        message: "Ask for the link Share shows.",
      });
  }
</script>

<div class={[CONTROL_GROUP, "justify-self-start px-1"]}>
  <Button
    icon={UsersRound}
    variant="plain"
    class={nearby.sharing ? SHARING : undefined}
    aria-label={nearby.sharing
      ? `Ensembles, sharing ${nearby.sharing.name}`
      : "Ensembles"}
    aria-haspopup="dialog"
    onclick={() => (open = true)}
  />
</div>

<!-- A toolbar it sits in may let taps through and hide; its dialogs mustn't inherit that -->
<div class="pointer-events-auto visible contents">
  <Sheet
    bind:open
    modal
    side="start"
    aria-label="Ensembles"
    class="max-w-3xl p-0 backdrop:bg-black/30 backdrop:backdrop-blur-none sm:w-1/2"
  >
    <div class="flex flex-col gap-2 py-2">
      <div class="flex items-center gap-2 ps-4 pe-2">
        <p class="grow">
          You're <span class="font-medium">{yourName}</span>
        </p>
        <Button
          icon={Pencil}
          variant="plain"
          aria-label="Change your name"
          onclick={rename}
        />
      </div>
      <List aria-label="Your ensembles">
        {@render place({ id: yourLibraryId(), name: YOUR_LIBRARY_NAME }, false)}
        {#each ensembles as ensemble (ensemble.id)}
          {@render place(ensemble, true)}
        {/each}
      </List>
      {#if nearby.available}
        <section aria-label="Nearby" class="flex flex-col">
          <h2 class="px-4 pt-2 text-sm text-m3-on-surface-variant">Nearby</h2>
          <List>
            {#each nearbyToJoin as ensemble (ensemble.link)}
              <ListItem
                href={resolve("/e/[ensemble]", {
                  ensemble: ensembleOfLink(ensemble.link)!,
                })}
              >
                {ensemble.name}
                {#snippet trailing()}
                  <span class="text-sm text-m3-primary">Join</span>
                {/snippet}
              </ListItem>
            {:else}
              <li class="px-4 py-2 text-sm text-m3-on-surface-variant">
                Ensembles appear here while someone nearby is sharing one.
              </li>
            {/each}
          </List>
        </section>
      {/if}
      <div class="flex flex-wrap gap-2 px-4 pt-2">
        <Button
          variant="filled"
          icon={Plus}
          onclick={() => newEnsemble(dialogs)}
        >
          New ensemble
        </Button>
        <Button variant="tonal" icon={LogIn} onclick={joinByLink}>
          Join by link
        </Button>
        <Button
          variant="plain"
          icon={Settings}
          onclick={() => goto(resolve("/settings"))}
        >
          Settings
        </Button>
      </div>
    </div>
  </Sheet>

  {#snippet place(ensemble: Ensemble, isEnsemble: boolean)}
    {@const here = ensemble.id === current}
    <ListItem
      href={resolve("/e/[ensemble]", { ensemble: ensemble.id })}
      aria-current={here ? "page" : undefined}
      class={here ? "bg-m3-secondary-container" : undefined}
    >
      {ensemble.name}
      {#snippet trailing()}
        {#if isEnsemble && nearby.available}
          {@const on = sharingNearby(ensemble)}
          <Button
            icon={Radio}
            variant="plain"
            class={on ? SHARING : undefined}
            aria-label={`Share ${ensemble.name} nearby`}
            aria-pressed={on}
            onclick={() => shareNearby(ensemble, !on)}
          />
        {/if}
        {#if isEnsemble || here}
          <Menu placement="bottom-end">
            {#snippet trigger(props)}
              <Button
                {...props}
                icon={EllipsisVertical}
                variant="plain"
                aria-label={`More for ${ensemble.name}`}
              />
            {/snippet}
            {#if isEnsemble}
              <MenuItem onSelect={() => share(ensemble)}>
                <QrCode size={16} />
                Share
              </MenuItem>
            {/if}
            {#if here && isEnsemble}
              <MenuItem onSelect={() => (showingMembers = true)}>
                <Users size={16} />
                Members
              </MenuItem>
            {/if}
            {#if here}
              <MenuItem onSelect={() => (choosingParts = true)}>
                <ListChecks size={16} />
                Your parts
              </MenuItem>
            {/if}
            {#if isEnsemble}
              <MenuItem onSelect={() => leave(ensemble)}>
                <LogOut size={16} />
                Leave
              </MenuItem>
            {/if}
          </Menu>
        {/if}
      {/snippet}
    </ListItem>
  {/snippet}

  {#if showing}
    <ShareDialog
      what={showing.name}
      url={linkTo(showing.id)}
      bind:open={() => true, (shown) => !shown && (showing = undefined)}
    />
  {/if}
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
</div>
