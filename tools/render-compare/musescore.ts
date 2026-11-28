import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";

const OUTPUT = join(import.meta.dirname, "target/musescore");
const TRIM_MARGIN = "10";
const PX_PER_MM = 96 / 25.4;
// MuseScore waits on a hidden dialog when it can't read a file.
const TIMEOUT = 30_000;
const TIMEOUT_PER_SCORE = 500;

/** Maps each MusicXML file to the pages MuseScore drew of it. */
export function drawInMuseScore(scores: string[]): Map<string, string[]> {
  rmSync(OUTPUT, { recursive: true, force: true });
  mkdirSync(OUTPUT, { recursive: true });
  const job = join(OUTPUT, "job.json");
  const draw = (score: string) => ({
    in: score,
    out: join(OUTPUT, `${basename(score, ".musicxml")}.svg`),
  });
  writeFileSync(job, JSON.stringify(scores.map(draw)));
  const { error } = spawnSync("mscore", ["-T", TRIM_MARGIN, "-j", job], {
    timeout: TIMEOUT + TIMEOUT_PER_SCORE * scores.length,
    killSignal: "SIGKILL",
  });
  if (error) console.warn(`MuseScore stopped early: ${error.message}`);
  return new Map(scores.map((score) => [score, pages(score)]));
}

function pages(score: string): string[] {
  const page = new RegExp(`^${basename(score, ".musicxml")}-(\\d+)\\.svg$`);
  return readdirSync(OUTPUT)
    .filter((file) => page.test(file))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((file) => join(OUTPUT, file))
    .map(sizeInPx);
}

// Viritura's report crops any SVG sized in mm as if it were one of the engine's own drawings.
function sizeInPx(svg: string): string {
  const content = readFileSync(svg, "utf8").replace(
    /(width|height)="([\d.]+)mm"/g,
    (_, dimension: string, mm: string) =>
      `${dimension}="${Number(mm) * PX_PER_MM}px"`,
  );
  writeFileSync(svg, content);
  return svg;
}
