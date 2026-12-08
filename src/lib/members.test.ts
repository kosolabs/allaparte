import { expect, test } from "vitest";
import * as Y from "yjs";
import { Members } from "./members.js";
import { FULL_SCORE } from "./parts-shown.js";
import { readViewSettings } from "./view-settings.js";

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
  const settings = { ...readViewSettings(undefined), staffSize: 10 };
  onIpad.setViewSettings(ana.id, settings);
  onIpad.setPartsShown(ana.id, "piece", ["P2"]);
  onIpad.setPartsOrder(ana.id, "piece", ["P2", "P1"]);

  sync(ipad, phone);
  const onPhone = new Members(phone);
  expect(onPhone.all.map((member) => member.name)).toEqual(["Ana", "Bea"]);
  expect(onPhone.viewSettings(ana.id)).toEqual(settings);
  expect(onPhone.partsShown(ana.id, "piece")).toEqual(["P2"]);
  expect(onPhone.partsShown(ana.id, "other piece")).toBe(FULL_SCORE);
  expect(onPhone.partsOrder(ana.id, "piece")).toEqual(["P2", "P1"]);
});

test("saving settings that didn't change adds nothing to the document", () => {
  const doc = new Y.Doc();
  const members = new Members(doc);
  const id = "ana";
  members.join({ id, name: "Ana" });
  members.setViewSettings(id, members.viewSettings(id));
  const before = Y.encodeStateAsUpdate(doc);
  members.setViewSettings(id, members.viewSettings(id));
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
  members.setViewSettings("ana", {
    ...readViewSettings(undefined),
    staffSize: 10,
  });
  members.setPartsShown("ana", "piece", ["P2"]);
  members.setPartsOrder("ana", "piece", ["P2", "P1"]);

  members.remove("ana");
  expect(members.all).toEqual([{ id: "bea", name: "Bea" }]);
  expect(members.viewSettings("ana")).toEqual(readViewSettings(undefined));
  expect(members.partsShown("ana", "piece")).toBe(FULL_SCORE);
  expect(members.partsOrder("ana", "piece")).toEqual([]);
});
