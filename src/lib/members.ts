import type * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";
import { FULL_SCORE, type PartsShown } from "./parts-shown.js";
import {
  readViewOverrides,
  type ViewLevels,
  type ViewOverrides,
} from "./view-settings.js";

export interface Member {
  id: string;
  name: string;
}

/** The entries a musician prefers to see, by name, and the order of the list. */
export interface PartsPreference {
  shown: readonly string[];
  order: readonly string[];
}

/**
 * The musicians of an ensemble and their settings, kept in its library
 * document under IDs that don't change when a name does.
 */
export class Members {
  readonly #doc: Y.Doc;
  readonly #subscribe: () => void;

  constructor(doc: Y.Doc) {
    this.#doc = doc;
    this.#subscribe = docSubscriber(doc);
  }

  get all(): Member[] {
    this.#subscribe();
    return Array.from(this.#names, ([id, { name }]) => ({ id, name })).sort(
      (a, b) => a.name.localeCompare(b.name),
    );
  }

  /** Lists a member under their account's current name. */
  join({ id, name }: Member) {
    setChanged(this.#names, id, { name });
  }

  /** Takes them off the list, with their settings. Their ink stays. */
  remove(memberId: string) {
    this.#doc.transact(() => {
      this.#names.delete(memberId);
      this.#viewSettings.delete(memberId);
      this.#preferredParts.delete(memberId);
      const maps = [this.#viewSettings, this.#partsShown, this.#partsOrder];
      for (const perPiece of maps) {
        for (const key of perPiece.keys()) {
          if (key.startsWith(`${memberId}/`)) perPiece.delete(key);
        }
      }
    });
  }

  viewLevels(memberId: string, pieceId: string): ViewLevels {
    const read = (key: string) =>
      readViewOverrides(this.#viewSettings.get(key));
    return { ensemble: read(memberId), piece: read(`${memberId}/${pieceId}`) };
  }

  setViewLevels(memberId: string, pieceId: string, levels: ViewLevels) {
    this.#doc.transact(() => {
      this.#setOverrides(memberId, levels.ensemble);
      this.#setOverrides(`${memberId}/${pieceId}`, levels.piece);
    });
  }

  #setOverrides(key: string, overrides: ViewOverrides) {
    if (Object.keys(overrides).length > 0) {
      setChanged(this.#viewSettings, key, overrides);
    } else if (this.#viewSettings.has(key)) {
      this.#viewSettings.delete(key);
    }
  }

  /** The parts they chose for the piece, if they chose any. */
  partsShown(memberId: string, pieceId: string): readonly string[] | undefined {
    const shown = this.#partsShown.get(`${memberId}/${pieceId}`);
    return shown === FULL_SCORE ? undefined : shown;
  }

  /** Choosing the full score clears their choice for the piece. */
  setPartsShown(memberId: string, pieceId: string, shown: PartsShown) {
    const key = `${memberId}/${pieceId}`;
    if (shown === FULL_SCORE) this.#partsShown.delete(key);
    else setChanged(this.#partsShown, key, shown);
  }

  partsOrder(memberId: string, pieceId: string): readonly string[] {
    return this.#partsOrder.get(`${memberId}/${pieceId}`) ?? [];
  }

  setPartsOrder(memberId: string, pieceId: string, order: readonly string[]) {
    setChanged(this.#partsOrder, `${memberId}/${pieceId}`, order);
  }

  preferredParts(memberId: string): PartsPreference {
    return this.#preferredParts.get(memberId) ?? { shown: [], order: [] };
  }

  setPreferredParts(memberId: string, preference: PartsPreference) {
    setChanged(this.#preferredParts, memberId, preference);
  }

  get #names() {
    return this.#doc.getMap<{ name: string }>("members");
  }

  /** Keyed by member for the ensemble, and by member and piece for a piece. */
  get #viewSettings() {
    return this.#doc.getMap<unknown>("viewSettings");
  }

  get #partsShown() {
    return this.#doc.getMap<PartsShown>("partsShown");
  }

  get #preferredParts() {
    return this.#doc.getMap<PartsPreference>("preferredParts");
  }

  get #partsOrder() {
    return this.#doc.getMap<readonly string[]>("partsOrder");
  }
}

/** Every write is shared and kept, so values that didn't change aren't. */
function setChanged<T>(map: Y.Map<T>, key: string, value: T) {
  if (JSON.stringify(map.get(key)) !== JSON.stringify(value)) {
    map.set(key, value);
  }
}
