<script lang="ts">
  import AccountGate from "#lib/components/account-gate.svelte";
  import SettingsPage from "#lib/components/settings-page.svelte";
</script>

<AccountGate>
  <SettingsPage />
</AccountGate>
