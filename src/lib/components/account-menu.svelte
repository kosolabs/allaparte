<script lang="ts">
  import { signIn, signOut, type Account } from "#lib/account.js";
  import { THEME_LABELS, THEMES } from "#lib/appearance.svelte.js";
  import { appearance } from "#lib/theme.svelte.js";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import {
    CircleUser,
    EllipsisVertical,
    LogIn,
    LogOut,
    Settings,
  } from "@lucide/svelte";
  import {
    Avatar,
    Button,
    Menu,
    MenuDivider,
    MenuGroup,
    MenuItem,
  } from "kosui";
  import type { Snippet } from "svelte";

  interface Props {
    account: Account | undefined;
    /** Items for what's on screen, which make this the screen's More menu. */
    actions?: Snippet;
  }

  const { account, actions }: Props = $props();
</script>

<Menu placement="bottom-end">
  {#snippet trigger(props)}
    {#if actions}
      <Button
        {...props}
        variant="plain"
        icon={EllipsisVertical}
        aria-label="More"
      />
    {:else if account}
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
  {#if actions}
    {@render actions()}
    <MenuDivider />
  {/if}
  <MenuGroup label="Theme">
    {#each THEMES as theme (theme)}
      <MenuItem
        checked={appearance.theme === theme}
        onSelect={() => (appearance.theme = theme)}
      >
        {THEME_LABELS[theme]}
      </MenuItem>
    {/each}
  </MenuGroup>
  <MenuDivider />
  {#if account}
    <MenuGroup label={account.name}>
      <MenuItem onSelect={() => goto(resolve("/settings"))}>
        <Settings size={16} />
        Settings
      </MenuItem>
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
