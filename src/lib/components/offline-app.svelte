<script lang="ts">
  import { keepOnDevice } from "#lib/offline-app.js";
  import { getToasts } from "kosui";
  import { onMount } from "svelte";

  const toasts = getToasts();

  onMount(() => {
    keepOnDevice(() =>
      toasts.show({
        message: "A new version of Allaparte is ready.",
        action: "Reload",
        duration: Infinity,
      }),
    );
  });
</script>
