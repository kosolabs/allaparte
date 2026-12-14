<script lang="ts">
  import AccountGate from "#lib/components/account-gate.svelte";
  import SettingsPage from "#lib/components/settings-page.svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  // Here rather than in the page, which mounts only once the account is
  // known, after the navigation that afterNavigate would have reported.
  let cameFromApp = false;
  afterNavigate(({ type }) => (cameFromApp ||= type !== "enter"));

  function back() {
    if (cameFromApp) history.back();
    else goto(resolve("/"));
  }
</script>

<AccountGate>
  <SettingsPage {back} />
</AccountGate>
