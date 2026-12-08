<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { getSignedIn } from "#lib/account.js";
  import AccountMenu from "#lib/components/account-menu.svelte";
  import ShareButton from "#lib/components/share-button.svelte";
  import { getEnsembleSession } from "#lib/ensemble-session.js";
  import { ArrowLeft } from "@lucide/svelte";
  import { Button, Tab, TabList, TabPanel, Tabs, TopAppBar } from "kosui";
  import type { Snippet } from "svelte";

  const { children }: { children: Snippet } = $props();

  const { account } = getSignedIn();
  const { id, name } = getEnsembleSession();

  const sections = {
    scores: resolve("/e/[ensemble]/(library)", { ensemble: id }),
    setlists: resolve("/e/[ensemble]/(library)/setlists", { ensemble: id }),
    members: resolve("/e/[ensemble]/(library)/members", { ensemble: id }),
    parts: resolve("/e/[ensemble]/(library)/parts", { ensemble: id }),
  };
  type Section = keyof typeof sections;

  const section = $derived(
    (Object.keys(sections) as Section[]).find(
      (key) => sections[key] === page.url.pathname,
    ) ?? "scores",
  );
</script>

<TopAppBar>
  {#snippet leading()}
    <Button
      href={resolve("/")}
      icon={ArrowLeft}
      aria-label="Your ensembles"
      variant="plain"
    />
  {/snippet}
  <h1 class="truncate">{name}</h1>
  {#snippet trailing()}
    <ShareButton what={name} />
    <AccountMenu {account} />
  {/snippet}
</TopAppBar>
<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  <Tabs
    class="flex flex-col gap-4"
    value={section}
    onChange={(value: Section) => goto(sections[value], { replaceState: true })}
  >
    <TabList aria-label="Ensemble">
      <Tab value="scores">Scores</Tab>
      <Tab value="setlists">Setlists</Tab>
      <Tab value="members">Members</Tab>
      <Tab value="parts">Your parts</Tab>
    </TabList>
    <TabPanel value={section}>{@render children()}</TabPanel>
  </Tabs>
</main>
