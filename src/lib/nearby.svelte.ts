/** An ensemble being shared on a device nearby. */
export interface NearbyEnsemble {
  name: string;
  link: string;
}

interface NativeHandler {
  postMessage(message: unknown): void;
}

declare global {
  interface Window {
    webkit?: { messageHandlers?: { nearby?: NativeHandler } };
  }
}

/**
 * Ensembles shared on devices nearby, which the iOS app finds over
 * Bluetooth and peer-to-peer Wi-Fi. A web page can't, so in a browser it
 * finds nothing.
 */
class Nearby {
  found = $state.raw<NearbyEnsemble[]>([]);
  /**
   * The ensemble this device announces nearby, until it's switched off or
   * the app is left.
   */
  sharing = $state.raw<NearbyEnsemble>();
  #browsing = 0;

  constructor() {
    addEventListener("nearbyensembles", (event) => {
      this.found = (event as CustomEvent<NearbyEnsemble[]>).detail;
    });
    addEventListener("visibilitychange", () => {
      if (document.hidden) this.share(undefined);
    });
  }

  get available(): boolean {
    return this.#native !== undefined;
  }

  /**
   * Looks for ensembles nearby until the returned function is called, and
   * until everything else that asked stops too.
   */
  browse(): () => void {
    if (this.#browsing++ === 0) this.#native?.postMessage({ browse: true });
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      if (--this.#browsing === 0) this.#native?.postMessage({ browse: false });
    };
  }

  /** Announces the ensemble nearby, in place of any other, or none. */
  share(ensemble: NearbyEnsemble | undefined) {
    this.sharing = ensemble;
    this.#native?.postMessage({ advertise: ensemble ?? null });
  }

  get #native() {
    return window.webkit?.messageHandlers?.nearby;
  }
}

export const nearby = new Nearby();
