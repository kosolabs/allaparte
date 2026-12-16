<script lang="ts">
  import { keepMusicDownloaded } from "#lib/download-music.js";
  import { keepOnDevice } from "#lib/offline-app.js";
  import { getToasts } from "kosui";
  import { onMount } from "svelte";

  const toasts = getToasts();

  onMount(() => {
    keepMusicDownloaded();
    keepOnDevice(() =>
      toasts.show({
        message: "A new version of Allaparte is ready.",
        action: "Reload",
        duration: Infinity,
      }),
    );
  });
</script>
