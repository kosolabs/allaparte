import { expect, test } from "vitest";
import * as Y from "yjs";
import { editText } from "./shared-text.js";

function devices(text: string) {
  const ipad = new Y.Doc();
  const phone = new Y.Doc();
  ipad.getText("note").insert(0, text);
  Y.applyUpdate(phone, Y.encodeStateAsUpdate(ipad));
  return [ipad, phone];
}

function sync(ipad: Y.Doc, phone: Y.Doc) {
  Y.applyUpdate(phone, Y.encodeStateAsUpdate(ipad));
  Y.applyUpdate(ipad, Y.encodeStateAsUpdate(phone));
}

test("edits made on two devices at once are both kept", () => {
  const [ipad, phone] = devices("Fix bar 12 and the ending");
  editText(ipad.getText("note"), "Fix bar 14 and the ending");
  editText(phone.getText("note"), "Fix bar 12 and the ending. Slower!");
  sync(ipad, phone);
  for (const doc of [ipad, phone]) {
    expect(doc.getText("note").toString()).toBe(
      "Fix bar 14 and the ending. Slower!",
    );
  }
});

test("an emoji can change to a similar one", () => {
  const [doc] = devices("Great 😀!");
  editText(doc.getText("note"), "Great 😁!");
  expect(doc.getText("note").toString()).toBe("Great 😁!");
});
