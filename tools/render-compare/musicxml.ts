import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseMnx } from "../../vendor/viritura/packages/format/src/index";
import { convertScoreToMusicXml } from "../../vendor/viritura/packages/musicxml/src/index";

const OUTPUT = join(import.meta.dirname, "target/musicxml");
// MuseScore can't read these. Viritura only keeps its own data in them.
const OTHER_NOTATIONS = /<other-notation.*?<\/other-notation>/gs;

/** Converts each MNX file it can, and maps it to its MusicXML file. */
export function convertToMusicXml(files: string[]): Map<string, string> {
  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(OUTPUT, { recursive: true });
  return new Map(
    files.flatMap((file) => {
      const score = join(OUTPUT, `${basename(file, ".mnx")}.musicxml`);
      try {
        const { xml } = convertScoreToMusicXml(
          parseMnx(JSON.parse(readFileSync(file, "utf8"))),
        );
        writeFileSync(score, xml.replace(OTHER_NOTATIONS, ""));
        return [[file, score]];
      } catch (error) {
        console.warn(`Can't convert ${file} to MusicXML: ${error}`);
        return [];
      }
    }),
  );
}
