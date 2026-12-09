import {
  readViewOverrides,
  type ViewLevels,
  type ViewOverrides,
} from "./view-settings.js";

const KEY = "allaparte.viewSettings";

interface Stored {
  device?: unknown;
  pieces?: Record<string, unknown>;
}

/**
 * The view settings kept on this device: those for every piece, and those
 * of pieces with settings of their own.
 */
export class DeviceSettings {
  readonly #storage: Storage;

  constructor(storage: Storage) {
    this.#storage = storage;
  }

  get view(): ViewOverrides {
    return readViewOverrides(this.#read().device);
  }

  setView(overrides: ViewOverrides) {
    this.#write({ ...this.#read(), device: overrides });
  }

  levels(pieceId: string): ViewLevels {
    const { device, pieces } = this.#read();
    return {
      device: readViewOverrides(device),
      piece: readViewOverrides(pieces?.[pieceId]),
    };
  }

  setLevels(pieceId: string, { device, piece }: ViewLevels) {
    const { [pieceId]: _, ...others } = this.#read().pieces ?? {};
    const pieces =
      Object.keys(piece).length > 0 ? { ...others, [pieceId]: piece } : others;
    this.#write({ device, pieces });
  }

  #read(): Stored {
    return JSON.parse(this.#storage.getItem(KEY) ?? "{}");
  }

  #write(stored: Stored) {
    this.#storage.setItem(KEY, JSON.stringify(stored));
  }
}
