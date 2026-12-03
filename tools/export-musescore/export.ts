import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  convertMxlToMnx,
  DiagnosticCollector,
} from "../../vendor/viritura/packages/musicxml/src/index.ts";
import { museScoreBarIds, withBarIds } from "./musescore-ids.ts";

// Until MuseScore's MNX export is complete: the music comes from its MusicXML
// export, and the bar IDs from the .mscz, so they stay the same from one
// revision to the next.

const MSCORE =
  process.env.MSCORE ?? "/Applications/MuseScore 4.app/Contents/MacOS/mscore";

const scores = process.argv.slice(2);
if (scores.length === 0) {
  throw new Error("Usage: pnpm export:musescore <score.mscz>...");
}

for (const mscz of scores) {
  try {
    console.log(await exportScore(mscz));
  } catch (error) {
    console.error(`${mscz}: ${(error as Error).message}`);
    process.exitCode = 1;
  }
}

async function exportScore(mscz: string) {
  const barIds = await museScoreBarIds(readFileSync(mscz));
  const diagnostics = new DiagnosticCollector();
  const converted = await convertMxlToMnx(exportMusicXml(mscz), {
    includeVendorExtensions: true,
    diagnostics,
  });
  const mnx = mscz.replace(/\.mscz$/i, ".mnx");
  writeFileSync(mnx, JSON.stringify(withBarIds(converted, barIds)));
  const messages = diagnostics
    .all()
    .map(({ severity, message }) => `\n  ${severity}: ${message}`);
  return `${mnx}: ${barIds.length} bars${messages.join("")}`;
}

function exportMusicXml(mscz: string) {
  const folder = mkdtempSync(join(tmpdir(), "export-musescore-"));
  try {
    const mxl = join(folder, "score.mxl");
    execFileSync(MSCORE, ["-o", mxl, mscz], { stdio: "ignore" });
    return readFileSync(mxl);
  } finally {
    rmSync(folder, { recursive: true });
  }
}
