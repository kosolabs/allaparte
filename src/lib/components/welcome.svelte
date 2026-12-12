<script lang="ts">
  import { asset } from "$app/paths";
  import ScoreView from "#lib/components/score-view.svelte";
  import { importScore, SCORE_FILES } from "#lib/import-score.js";
  import { Ink } from "#lib/ink.svelte.js";
  import type { Json } from "#lib/json.js";
  import { readMetadata } from "#lib/metadata.js";
  import { FULL_SCORE, type PartsShown } from "#lib/parts-shown.js";
  import { DEFAULT_VIEW_SETTINGS } from "#lib/view-settings.js";
  import { signIn, signOut, type Account } from "#lib/account.js";
  import { ArrowLeft, FolderOpen, LogIn, LogOut } from "@lucide/svelte";
  import { Alert, Button } from "kosui";
  import * as Y from "yjs";

  const { account }: { account?: Account } = $props();

  // Everything here lives only as long as the page.
  let opened = $state.raw<{ mnx: Json; title: string; ink: Ink }>();
  let settings = $state(structuredClone(DEFAULT_VIEW_SETTINGS));
  let shownParts = $state<PartsShown>(FULL_SCORE);
  let partsOrder = $state<readonly string[]>([]);
  let opening = $state(false);
  let error = $state<string>();
  let input = $state<HTMLInputElement>();

  async function open(file: File | undefined) {
    if (!file) return;
    opening = true;
    error = undefined;
    try {
      const { mnx } = await importScore(file);
      opened = {
        mnx,
        title: readMetadata(mnx).title ?? file.name.replace(/\.[^.]+$/, ""),
        ink: new Ink(new Y.Doc(), "reader"),
      };
      shownParts = FULL_SCORE;
      partsOrder = [];
    } catch (cause) {
      error = String(cause);
    }
    opening = false;
  }

  function choose() {
    const file = input!.files?.[0];
    input!.value = "";
    open(file);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    open(event.dataTransfer?.files[0]);
  }
</script>

<svelte:window ondragover={(event) => event.preventDefault()} ondrop={drop} />

{#if opened}
  <ScoreView
    mnx={opened.mnx}
    removedBars={new Map()}
    title={opened.title}
    account={undefined}
    bind:settings
    bind:shownParts
    bind:partsOrder
    ink={opened.ink}
    othersInk={[]}
  >
    {#snippet start()}
      <Button
        icon={ArrowLeft}
        aria-label="Back"
        variant="plain"
        onclick={() => (opened = undefined)}
      />
    {/snippet}
  </ScoreView>
{:else}
  <main
    class="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 p-6 text-center"
  >
    <img src={asset("favicon.svg")} alt="" class="size-16" />
    <div class="flex flex-col gap-2">
      <h1 class="text-3xl">Allaparte</h1>
      <p>
        Sheet music for ensembles. Everyone reads the same up-to-date score, and
        each musician decides how their part looks.
      </p>
      <p>We're actively developing, so Allaparte is currently invite-only.</p>
      {#if account}
        <p>
          You're signed in as {account.email}, which hasn't been invited. If
          your ensemble sent you its link, open it to join.
        </p>
      {/if}
    </div>
    <div class="flex flex-wrap justify-center gap-2">
      {#if account}
        <Button variant="filled" icon={LogOut} onclick={signOut}
          >Sign out</Button
        >
      {:else}
        <Button variant="filled" icon={LogIn} onclick={signIn}>Sign in</Button>
      {/if}
      <Button
        variant="outlined"
        icon={FolderOpen}
        disabled={opening}
        onclick={() => input!.click()}
      >
        {opening ? "Opening…" : "Open a score"}
      </Button>
    </div>
    <input
      bind:this={input}
      class="hidden"
      type="file"
      accept={SCORE_FILES}
      onchange={choose}
    />
    {#if error}<Alert color="error">{error}</Alert>{/if}
    <p class="text-sm text-m3-on-surface-variant">
      {#if !account}Sign in to see your ensembles.{/if}
      Open an MNX or MusicXML file to try Allaparte: it stays on this device and is
      gone when you close the page.
    </p>
  </main>
{/if}
