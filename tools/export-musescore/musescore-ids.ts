import { DOMParser, type Element } from "@xmldom/xmldom";
import JSZip from "jszip";

/**
 * The IDs MuseScore keeps for a score's bars, in order: an `eid` on each
 * measure of the score's first staff. MuseScore 4.6 and later save them in
 * the .mscz, and its MNX export uses them as the bars' IDs. Older versions
 * make new ones each time a score is opened.
 */
export async function museScoreBarIds(mscz: Uint8Array): Promise<string[]> {
  const zip = await JSZip.loadAsync(mscz);
  const file = Object.values(zip.files).find(
    ({ dir, name }) => !dir && !name.includes("/") && name.endsWith(".mscx"),
  );
  if (!file) throw new Error("There's no score in the .mscz.");
  const document = new DOMParser().parseFromString(
    await file.async("string"),
    "text/xml",
  );
  const [score] = children(document.documentElement!, "Score");
  const [staff] = children(score, "Staff");
  const ids = children(staff, "Measure").map(
    (measure) => children(measure, "eid")[0]?.textContent ?? "",
  );
  if (ids.some((id) => !id)) {
    throw new Error(
      "It has no bar IDs. Open and save it in MuseScore 4.6 or later.",
    );
  }
  return ids;
}

function children(parent: Element, name: string): Element[] {
  return Array.from(parent.childNodes).filter(
    (node): node is Element =>
      node.nodeType === node.ELEMENT_NODE && node.nodeName === name,
  );
}

type Mnx = Record<string, unknown>;

/**
 * The converted score with MuseScore's bar IDs. The converter's IDs are
 * unique, so any value equal to one of its bar IDs refers to that bar.
 */
export function withBarIds(converted: Mnx, barIds: string[]): Mnx {
  const global = converted.global as { measures: { id: string }[] };
  const from = global.measures.map((measure) => measure.id);
  if (from.length !== barIds.length) {
    throw new Error(
      `MuseScore has ${barIds.length} bars but its MusicXML has ${from.length}.`,
    );
  }
  const renamed = new Map(from.map((id, index) => [id, barIds[index]]));
  return JSON.parse(JSON.stringify(converted), (_, value) =>
    typeof value === "string" ? (renamed.get(value) ?? value) : value,
  );
}
