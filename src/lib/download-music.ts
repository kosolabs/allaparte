import { yourEnsembles } from "./ensemble.js";
import { inkRoomId } from "./ink.svelte.js";
import { piecesOf } from "./library.js";
import { catchUp, findRoomsOnDevice } from "./room.js";

/**
 * Keeps every piece of every ensemble on the device, so each opens offline:
 * now, and whenever the device reconnects or the app is shown again.
 */
export function keepMusicDownloaded() {
  let downloading: Promise<void> | undefined;
  const refresh = () => {
    if (!navigator.onLine) return;
    downloading ??= downloadMusic()
      .catch((cause) => console.warn("Couldn't download the music", cause))
      .finally(() => (downloading = undefined));
  };
  findRoomsOnDevice().then(refresh);
  addEventListener("online", refresh);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refresh();
  });
}

async function downloadMusic() {
  for (const ensemble of await yourEnsembles()) {
    const library = await catchUp(ensemble.id);
    for (const id of piecesOf(library).keys()) {
      await catchUp(id);
      await catchUp(inkRoomId(id));
    }
  }
}
