import JSZip from "jszip";
import { expect, test } from "vitest";
import { convertMusicXmlToMnx } from "../../vendor/viritura/packages/musicxml/src/index.ts";
import { museScoreBarIds, withBarIds } from "./musescore-ids.ts";

// Two bars with a crescendo from the first into the second.
const MUSICXML = `<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Violin</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <direction><direction-type><wedge type="crescendo"/></direction-type></direction>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><type>half</type></note>
      <direction><direction-type><wedge type="stop"/></direction-type></direction>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>2</duration><type>half</type></note>
    </measure>
  </part>
</score-partwise>`;

/** A .mscz whose first staff has bars with these IDs. */
async function mscz(...barIds: (string | undefined)[]) {
  const measures = barIds.map((id) =>
    id ? `<Measure><eid>${id}</eid><voice/></Measure>` : "<Measure/>",
  );
  const zip = new JSZip();
  zip.file(
    "Song.mscx",
    `<museScore version="4.70"><Score>
      <Part><Staff id="1"/></Part>
      <Staff id="1"><VBox><eid>title</eid></VBox>${measures.join("")}</Staff>
      <Staff id="2"><Measure><eid>other</eid></Measure></Staff>
    </Score></museScore>`,
  );
  zip.file("Excerpts/Violin/Violin.mscx", "<museScore/>");
  return zip.generateAsync({ type: "uint8array" });
}

test("gives the score MuseScore's bar IDs, wherever the bars are referred to", async () => {
  const converted = convertMusicXmlToMnx(MUSICXML);

  const mnx = withBarIds(
    converted,
    await museScoreBarIds(await mscz("a", "b")),
  );

  expect(mnx.global).toMatchObject({ measures: [{ id: "a" }, { id: "b" }] });
  expect(JSON.stringify(mnx.parts)).toContain(`"measure":"b"`);
});

test("refuses a score saved without bar IDs", async () => {
  await expect(museScoreBarIds(await mscz("a", undefined))).rejects.toThrow(
    "MuseScore 4.6",
  );
});

test("refuses bar IDs for different bars", async () => {
  const converted = convertMusicXmlToMnx(MUSICXML);

  expect(() => withBarIds(converted, ["a"])).toThrow("1 bars");
});
