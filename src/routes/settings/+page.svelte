<script lang="ts">
  import { currentAccount } from "#lib/account.js";
  import SettingsPage from "#lib/components/settings-page.svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  // Offline on a device no one has signed in on, settings still open.
  const account = currentAccount().catch(() => undefined);

  // Here rather than in the page, which mounts only once the account is
  // known, after the navigation that afterNavigate would have reported.
  let cameFromApp = false;
  afterNavigate(({ type }) => (cameFromApp ||= type !== "enter"));

  function back() {
    if (cameFromApp) history.back();
    else goto(resolve("/"));
  }
</script>

{#await account then account}
  <SettingsPage {account} {back} />
{/await}
