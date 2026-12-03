import { generateRoomId } from "#viritura/crdt/roomId.ts";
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

  add(name: string): Member {
    const id = generateRoomId();
    this.#names.set(id, { name });
    return { id, name };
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

  get #names() {
    return this.#doc.getMap<{ name: string }>("members");
  }

  get #viewSettings() {
    return this.#doc.getMap<unknown>("viewSettings");
  }

  get #partsShown() {
    return this.#doc.getMap<PartsShown>("partsShown");
  }
}

/** Every write is shared and kept, so values that didn't change aren't. */
function setChanged<T>(map: Y.Map<T>, key: string, value: T) {
  if (JSON.stringify(map.get(key)) !== JSON.stringify(value)) {
    map.set(key, value);
  }
}

/** The member using this device in an ensemble, if they've said. */
export function rememberedMember(ensembleId: string) {
  return localStorage.getItem(deviceKey(ensembleId)) ?? undefined;
}

export function rememberMember(ensembleId: string, memberId?: string) {
  if (memberId) localStorage.setItem(deviceKey(ensembleId), memberId);
  else localStorage.removeItem(deviceKey(ensembleId));
}

function deviceKey(ensembleId: string) {
  return `allaparte.member.${ensembleId}`;
}
