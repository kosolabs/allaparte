import { createSubscriber } from "svelte/reactivity";
import type * as Y from "yjs";

/**
 * Text for an editor to bind to. Unlike `docSubscriber`, it follows others'
 * edits at once: an editor even briefly behind would undo them on typing.
 */
export function sharedText(text: Y.Text) {
  const subscribe = createSubscriber((update) => {
    text.observe(update);
    return () => text.unobserve(update);
  });
  return {
    get value() {
      subscribe();
      return text.toString();
    },
    set value(next) {
      editText(text, next);
    },
  };
}

/**
 * Changes only what differs, so edits made elsewhere at the same time are
 * kept. It compares whole characters, as Yjs can't split an emoji.
 */
export function editText(text: Y.Text, next: string) {
  const before = [...text.toString()];
  const after = [...next];
  const shorter = Math.min(before.length, after.length);
  let start = 0;
  while (start < shorter && before[start] === after[start]) start++;
  let end = 0;
  while (end < shorter - start && before.at(-1 - end) === after.at(-1 - end)) {
    end++;
  }
  const at = before.slice(0, start).join("").length;
  const removed = before.slice(start, before.length - end).join("").length;
  const added = after.slice(start, after.length - end).join("");
  text.doc?.transact(() => {
    if (removed) text.delete(at, removed);
    if (added) text.insert(at, added);
  });
}
