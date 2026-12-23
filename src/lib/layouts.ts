import type {
  DisplayList,
  LayoutOptions,
  LayoutWorker,
} from "#viritura/engine";
import type { Json } from "./json.js";

/** How many layouts to remember: a piece, those beside it, and a few more. */
const REMEMBERED = 6;

export interface LayoutRequest {
  mnx: Json;
  options: LayoutOptions & { spatium: number };
}

/**
 * Lays scores out one at a time, the newest request first, and remembers the
 * latest layouts. Its one worker stays, as an engine that has warmed up is
 * faster.
 */
export class Layouts {
  readonly #startWorker: () => Promise<LayoutWorker>;
  #worker?: Promise<LayoutWorker>;
  readonly #remembered = new Map<string, Promise<DisplayList>>();
  readonly #waiting: (() => Promise<void>)[] = [];
  #working = false;

  constructor(startWorker: () => Promise<LayoutWorker>) {
    this.#startWorker = startWorker;
  }

  lay(request: LayoutRequest): Promise<DisplayList> {
    const key = JSON.stringify(request);
    const layout = this.#remembered.get(key) ?? this.#queue(key, request);
    // Put last, as the one used most recently.
    this.#remembered.delete(key);
    this.#remembered.set(key, layout);
    if (this.#remembered.size > REMEMBERED) {
      this.#remembered.delete(this.#remembered.keys().next().value!);
    }
    return layout;
  }

  #queue(key: string, { mnx, options }: LayoutRequest) {
    const { promise, resolve, reject } = Promise.withResolvers<DisplayList>();
    this.#waiting.push(async () => {
      try {
        this.#worker ??= this.#startWorker();
        resolve(await (await this.#worker).layout(mnx, options));
      } catch (cause) {
        this.#remembered.delete(key);
        this.#replaceWorker();
        reject(cause);
      }
    });
    void this.#work();
    return promise;
  }

  async #work() {
    if (this.#working) return;
    this.#working = true;
    for (let next; (next = this.#waiting.pop());) await next();
    this.#working = false;
  }

  /** A worker that failed may have crashed, so the next layout starts afresh. */
  #replaceWorker() {
    this.#worker?.then(
      (worker) => worker.dispose(),
      () => undefined,
    );
    this.#worker = undefined;
  }
}
