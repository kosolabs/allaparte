import { expect, test } from "vitest";
import * as Y from "yjs";
import { readMetadata } from "./metadata.js";
import { readScore, renameScore, writeScore } from "./score.js";

test("a score survives the round trip through its document and a peer", () => {
  const mnx = {
    mnx: { version: 1 },
    parts: [{ id: "violin", measures: [{ sequences: [] }] }],
  };
  const doc = new Y.Doc();
  expect(readScore(doc)).toBeUndefined();

  writeScore(doc, mnx);
  const peer = new Y.Doc();
  Y.applyUpdate(peer, Y.encodeStateAsUpdate(doc));

  expect(readScore(peer)).toEqual(mnx);
});

test("renaming a score keeps its other metadata", () => {
  const doc = new Y.Doc();
  writeScore(doc, {
    mnx: { version: 1 },
    _x: { viritura: { metadata: { title: "Quejas", composer: "Troilo" } } },
  });

  renameScore(doc, "Quejas de Bandoneón");

  expect(readMetadata(readScore(doc)!)).toEqual({
    title: "Quejas de Bandoneón",
    composer: "Troilo",
  });
});
