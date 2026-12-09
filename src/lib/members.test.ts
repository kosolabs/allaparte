import { expect, test } from "vitest";
import * as Y from "yjs";
import { Members } from "./members.js";
import { FULL_SCORE } from "./parts-shown.js";
import type { ViewLevels } from "./view-settings.js";

function sync(from: Y.Doc, to: Y.Doc) {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from));
}

test("a member's settings follow them to another device", () => {
  const ipad = new Y.Doc();
  const phone = new Y.Doc();
  const onIpad = new Members(ipad);
  const ana = { id: "ana", name: "Ana" };
  onIpad.join(ana);
  onIpad.join({ id: "bea", name: "Bea" });
  const levels: ViewLevels = {
    ensemble: { staffSize: 10 },
    piece: { mode: "scroll" },
  };
  onIpad.setViewLevels(ana.id, "piece", levels);
  onIpad.setPartsShown(ana.id, "piece", ["P2"]);
  onIpad.setPartsOrder(ana.id, "piece", ["P2", "P1"]);
  const preference = { shown: ["Tpt. 1"], order: ["Tpt. 1", "Voice"] };
  onIpad.setPreferredParts(ana.id, preference);

  sync(ipad, phone);
  const onPhone = new Members(phone);
  expect(onPhone.all.map((member) => member.name)).toEqual(["Ana", "Bea"]);
  expect(onPhone.viewLevels(ana.id, "piece")).toEqual(levels);
  expect(onPhone.viewLevels(ana.id, "other piece")).toEqual({
    ensemble: { staffSize: 10 },
    piece: {},
  });
  expect(onPhone.partsShown(ana.id, "piece")).toEqual(["P2"]);
  expect(onPhone.partsShown(ana.id, "other piece")).toBeUndefined();
  expect(onPhone.partsOrder(ana.id, "piece")).toEqual(["P2", "P1"]);
  expect(onPhone.preferredParts(ana.id)).toEqual(preference);
});

test("saving settings that didn't change adds nothing to the document", () => {
  const doc = new Y.Doc();
  const members = new Members(doc);
  const id = "ana";
  members.join({ id, name: "Ana" });
  const levels = { ensemble: { staffSize: 10 }, piece: {} };
  members.setViewLevels(id, "piece", levels);
  const before = Y.encodeStateAsUpdate(doc);
  members.setViewLevels(id, "piece", members.viewLevels(id, "piece"));
  expect(Y.encodeStateAsUpdate(doc)).toEqual(before);
});

test("a member's name follows their account's", () => {
  const members = new Members(new Y.Doc());
  members.join({ id: "ana", name: "Ana" });
  members.join({ id: "ana", name: "Ana Ruiz" });
  expect(members.all).toEqual([{ id: "ana", name: "Ana Ruiz" }]);
});

test("a removed member leaves the list, with their settings", () => {
  const members = new Members(new Y.Doc());
  members.join({ id: "ana", name: "Ana" });
  members.join({ id: "bea", name: "Bea" });
  members.setViewLevels("ana", "piece", {
    ensemble: { staffSize: 10 },
    piece: { mode: "scroll" },
  });
  members.setPartsShown("ana", "piece", ["P2"]);
  members.setPartsOrder("ana", "piece", ["P2", "P1"]);
  members.setPreferredParts("ana", { shown: ["Voice"], order: ["Voice"] });

  members.remove("ana");
  expect(members.all).toEqual([{ id: "bea", name: "Bea" }]);
  expect(members.viewLevels("ana", "piece")).toEqual({
    ensemble: {},
    piece: {},
  });
  expect(members.partsShown("ana", "piece")).toBeUndefined();
  expect(members.partsOrder("ana", "piece")).toEqual([]);
  expect(members.preferredParts("ana")).toEqual({ shown: [], order: [] });
});

test("choosing the full score clears a member's choice for the piece", () => {
  const members = new Members(new Y.Doc());
  members.setPartsShown("ana", "piece", ["P2"]);
  members.setPartsShown("ana", "piece", FULL_SCORE);
  expect(members.partsShown("ana", "piece")).toBeUndefined();
});
