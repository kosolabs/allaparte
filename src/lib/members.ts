import type * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";
import { FULL_SCORE, type PartsShown } from "./parts-shown.js";
import { readViewSettings, type ViewSettings } from "./view-settings.js";

export interface Member {
  id: string;
  name: string;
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
      for (const perPiece of [this.#partsShown, this.#partsOrder]) {
        for (const key of perPiece.keys()) {
          if (key.startsWith(`${memberId}/`)) perPiece.delete(key);
        }
      }
    });
  }

  viewSettings(memberId: string): ViewSettings {
    return readViewSettings(this.#viewSettings.get(memberId));
  }

  setViewSettings(memberId: string, settings: ViewSettings) {
    setChanged(this.#viewSettings, memberId, settings);
  }

  partsShown(memberId: string, pieceId: string): PartsShown {
    return this.#partsShown.get(`${memberId}/${pieceId}`) ?? FULL_SCORE;
  }

  setPartsShown(memberId: string, pieceId: string, shown: PartsShown) {
    setChanged(this.#partsShown, `${memberId}/${pieceId}`, shown);
  }

  partsOrder(memberId: string, pieceId: string): readonly string[] {
    return this.#partsOrder.get(`${memberId}/${pieceId}`) ?? [];
  }

  setPartsOrder(memberId: string, pieceId: string, order: readonly string[]) {
    setChanged(this.#partsOrder, `${memberId}/${pieceId}`, order);
  }

  get #names() {
    return this.#doc.getMap<{ name: string }>("members");
  }

  get #viewSettings() {
    return this.#doc.getMap<unknown>("viewSettings");
  }

  get #partsShown() {
    return this.#doc.getMap<PartsShown>("partsShown");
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
