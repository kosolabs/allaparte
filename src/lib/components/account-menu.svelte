<script lang="ts">
  import { signIn, signOut, type Account } from "#lib/account.js";
  import { appearance, THEMES, type Theme } from "#lib/theme.svelte.js";
  import { CircleUser, LogIn, LogOut } from "@lucide/svelte";
  import {
    Avatar,
    Button,
    Menu,
    MenuDivider,
    MenuGroup,
    MenuItem,
  } from "kosui";

  const { account }: { account: Account | undefined } = $props();

  const labels: Record<Theme, string> = {
    light: "Light",
    dark: "Dark",
    system: "System",
  };
</script>

<Menu placement="bottom-end">
  {#snippet trigger(props)}
    {#if account}
      <Button {...props} variant="plain" aria-label="Account" class="p-0">
        <Avatar src={account.picture} aria-hidden="true">
          {account.name.charAt(0).toUpperCase()}
        </Avatar>
      </Button>
    {:else}
      <Button
        {...props}
        variant="plain"
        icon={CircleUser}
        aria-label="Account"
      />
    {/if}
  {/snippet}
  <MenuGroup label="Theme">
    {#each THEMES as theme (theme)}
      <MenuItem
        checked={appearance.theme === theme}
        onSelect={() => (appearance.theme = theme)}
      >
        {labels[theme]}
      </MenuItem>
    {/each}
  </MenuGroup>
  <MenuDivider />
  {#if account}
    <MenuGroup label={account.name}>
      <MenuItem onSelect={signOut}>
        <LogOut size={16} />
        Sign out
      </MenuItem>
    </MenuGroup>
  {:else}
    <MenuItem onSelect={signIn}>
      <LogIn size={16} />
      Sign in
    </MenuItem>
  {/if}
</Menu>
