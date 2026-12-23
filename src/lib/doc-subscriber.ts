import { createSubscriber } from "svelte/reactivity";
import type * as Y from "yjs";

const SETTLE_MS = 100;

/**
 * Re-runs whatever reads the document: at once for an edit made here, and
 * after each burst of edits from elsewhere.
 */
export function docSubscriber(doc: Y.Doc): () => void {
  return createSubscriber((update) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = (
      _: Uint8Array,
      _origin: unknown,
      _doc: Y.Doc,
      { local }: Y.Transaction,
    ) => {
      clearTimeout(timer);
      if (local) update();
      else timer = setTimeout(update, SETTLE_MS);
    };
    doc.on("update", settle);
    return () => {
      clearTimeout(timer);
      doc.off("update", settle);
    };
  });
}
