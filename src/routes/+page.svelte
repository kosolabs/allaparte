<script lang="ts">
  import { getSignedIn, signOut } from "#lib/account.js";
  import { Button } from "kosui";

  const { account } = getSignedIn();
</script>

<main class="mx-auto flex max-w-2xl flex-col gap-4 p-4">
  <header class="flex items-center justify-between">
    <h1 class="text-2xl">Allaparte</h1>
    <Button variant="text" onclick={signOut}>Sign out</Button>
  </header>
  <p>
    Signed in as {account.name}. Open your ensemble's link to see its music.
  </p>
</main>
