import {
  byName,
  readManifest,
  recordTests,
  workingTree,
} from "../../vendor/viritura/tools/render-report/recording";
import {
  type ReportImage,
  writeReport,
} from "../../vendor/viritura/tools/render-report/report";
import { drawInMuseScore } from "./musescore";
import { convertToMusicXml } from "./musicxml";
import { drawInVerovio } from "./verovio";

const ENGINES = [
  { name: "MuseScore", draw: drawInMuseScore },
  { name: "Verovio", draw: drawInVerovio },
];

const tests = process.argv.slice(2);
if (tests.length === 0) throw new Error("Usage: pnpm render:compare <test>...");

const renderings = readManifest(recordTests(tests)).sort(byName);
const scores = convertToMusicXml([...new Set(renderings.map((r) => r.mnx))]);
const drawings = ENGINES.map(({ name, draw }) => ({
  engine: name,
  drawn: draw([...scores.values()]),
}));
const sections = renderings.map(({ name, mnx, pages }) => {
  const score = scores.get(mnx);
  const others = drawings.flatMap(({ engine, drawn }) =>
    labelled(engine, (score !== undefined && drawn.get(score)) || []),
  );
  return { name, mnx, images: [...labelled("Viritura", pages), ...others] };
});
console.log(`${sections.length} drawings`);
const names = tests.join("+").replace(/[^\w.+-]/g, "_");
const name = `compare-${names}-${workingTree().slice(0, 8)}`;
console.log(writeReport(name, tests.join(", "), sections));

function labelled(engine: string, pages: string[]): ReportImage[] {
  if (pages.length === 0) return [{ label: engine, svg: undefined }];
  return pages.map((svg, i) => ({
    label: pages.length > 1 ? `${engine} (page ${i + 1})` : engine,
    svg,
  }));
}
