import { syncJsonToYDoc } from "#viritura/crdt/yProjection/syncJsonToYDoc.ts";
import { readJsonFromYDoc } from "#viritura/crdt/yProjection/yDocToJson.ts";
import type * as Y from "yjs";
import type { Json } from "./json.js";
import { readMetadata } from "./metadata.js";

// Viritura's editor reads the score from this key.
const SCORE_ROOT = "score";
const REMOVED_BARS = "removedBars";

export function readScore(doc: Y.Doc): Json | undefined {
  return doc.getMap(SCORE_ROOT).size > 0
    ? readJsonFromYDoc(doc, SCORE_ROOT)
    : undefined;
}

export function writeScore(doc: Y.Doc, mnx: Json) {
  syncJsonToYDoc(mnx, doc, SCORE_ROOT);
}

/** Retitles the score, where every library that has the piece reads it. */
export function renameScore(doc: Y.Doc, title: string) {
  const mnx = readScore(doc);
  if (!mnx) return;
  const extensions = (mnx._x ?? {}) as { viritura?: Json };
  const viritura = extensions.viritura ?? {};
  const metadata = { ...readMetadata(mnx), title };
  writeScore(doc, {
    ...mnx,
    _x: { ...extensions, viritura: { ...viritura, metadata } },
  });
}

/** Bars that revisions removed, and the bars their ink moved to. */
export function readRemovedBars(doc: Y.Doc): Map<string, string> {
  return new Map(doc.getMap<string>(REMOVED_BARS).entries());
}

export function addRemovedBars(doc: Y.Doc, removed: Map<string, string>) {
  const map = doc.getMap<string>(REMOVED_BARS);
  for (const [bar, inkMovesTo] of removed) map.set(bar, inkMovesTo);
}
