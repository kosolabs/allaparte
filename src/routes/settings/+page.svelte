<script lang="ts">
  import SettingsPage from "#lib/components/settings-page.svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";

  let cameFromApp = false;
  afterNavigate(({ type }) => (cameFromApp ||= type !== "enter"));

  function back() {
    if (cameFromApp) history.back();
    else goto(resolve("/"));
  }
</script>

<SettingsPage {back} />
