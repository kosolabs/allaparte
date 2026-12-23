import { expect, test } from "vitest";
import * as Y from "yjs";
import { piecesOf, recordPiece, scoreFacts } from "./library.js";

test("recording what's already known changes nothing", () => {
  const doc = new Y.Doc();
  const opening = { fifths: -4, time: { count: 4, unit: 4 } };
  piecesOf(doc).set("tigre", { title: "Tigre Viejo", ensembles: ["band"] });

  expect(recordPiece(doc, "tigre", { opening, hasNote: true })).toBe(true);
  expect(piecesOf(doc).get("tigre")).toEqual({
    title: "Tigre Viejo",
    ensembles: ["band"],
    opening,
    hasNote: true,
  });
  expect(recordPiece(doc, "tigre", { opening: { ...opening } })).toBe(false);
});

test("a piece that has left the library isn't put back", () => {
  const doc = new Y.Doc();
  expect(recordPiece(doc, "tigre", { hasNote: true })).toBe(false);
  expect(piecesOf(doc).size).toBe(0);
});

test("a composer corrected in the score is corrected in the library", () => {
  const doc = new Y.Doc();
  piecesOf(doc).set("tigre", { title: "Tigre Viejo", composer: "Troilo" });
  const score = (metadata: object) =>
    scoreFacts({
      global: { measures: [] },
      parts: [],
      _x: { viritura: { metadata } },
    });

  recordPiece(doc, "tigre", score({ composer: "Fresedo" }));
  expect(piecesOf(doc).get("tigre")?.composer).toBe("Fresedo");
  recordPiece(doc, "tigre", score({}));
  expect(piecesOf(doc).get("tigre")?.composer).toBeUndefined();
});
