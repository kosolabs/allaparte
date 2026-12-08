import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { importScore } from "../../src/lib/import-score.ts";

const USAGE = `Usage: pnpm render:musicxml FILE [OPTIONS]

Converts a MusicXML file (.musicxml, .xml or .mxl) to MNX the way Allaparte
imports it, then draws it with \`pnpm render\`, which takes the same OPTIONS.
Converter warnings go to standard error.`;

const [file, ...options] = process.argv.slice(2);
if (file === undefined || file === "-h" || file === "--help") {
  console.log(USAGE);
  process.exit(file === undefined ? 2 : 0);
}

const { mnx, diagnostics } = await importScore(
  new File([readFileSync(file)], basename(file)),
);
for (const { severity, message } of diagnostics) {
  console.error(`${severity}: ${message}`);
}

const render = spawnSync(
  "cargo",
  [
    "run",
    "-q",
    "--manifest-path",
    join(import.meta.dirname, "../render-mnx/Cargo.toml"),
    "--",
    ...options,
  ],
  { input: JSON.stringify(mnx), stdio: ["pipe", "inherit", "inherit"] },
);
process.exit(render.status ?? 1);
