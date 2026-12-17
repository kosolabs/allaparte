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

  constructor() {
    addEventListener("nearbyensembles", (event) => {
      this.found = (event as CustomEvent<NearbyEnsemble[]>).detail;
    });
  }

  get available(): boolean {
    return this.#native !== undefined;
  }

  /** Looks for ensembles nearby until the returned function is called. */
  browse(): () => void {
    this.#native?.postMessage({ browse: true });
    return () => this.#native?.postMessage({ browse: false });
  }

  /** Announces an ensemble nearby until the returned function is called. */
  advertise(ensemble: NearbyEnsemble): () => void {
    this.#native?.postMessage({ advertise: ensemble });
    return () => this.#native?.postMessage({ advertise: null });
  }

  get #native() {
    return window.webkit?.messageHandlers?.nearby;
  }
}

export const nearby = new Nearby();
