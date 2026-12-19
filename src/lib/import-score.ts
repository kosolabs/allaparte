import {
  convertMusicXmlToMnx,
  convertMxlToMnx,
  DiagnosticCollector,
  type MnxDiagnostic,
} from "#viritura/musicxml";
import type { Json } from "./json.js";

export interface ImportedScore {
  mnx: Json;
  diagnostics: readonly MnxDiagnostic[];
}

const EXTENSIONS = ".mnx,.mxl,.musicxml";

/**
 * What a file input accepts. On iOS, a score's type is whatever its storage
 * says, and Google Drive's is plain data, so iOS is let offer any file.
 */
export const SCORE_FILES = isIos()
  ? `${EXTENSIONS},application/octet-stream`
  : EXTENSIONS;

export async function importScore(file: File): Promise<ImportedScore> {
  const diagnostics = new DiagnosticCollector();
  const mnx = (await convert(file, diagnostics)) as Json;
  return { mnx, diagnostics: diagnostics.all() };
}

async function convert(
  file: File,
  diagnostics: DiagnosticCollector,
): Promise<object> {
  const options = { includeVendorExtensions: true, diagnostics };
  switch (file.name.toLowerCase().split(".").at(-1)) {
    case "mxl":
      return convertMxlToMnx(await file.arrayBuffer(), options);
    case "musicxml":
      return convertMusicXmlToMnx(await file.text(), options);
    case "mnx":
      return JSON.parse(await file.text());
    default:
      throw new Error("Choose a .mxl, .musicxml or .mnx file.");
  }
}

/** iPadOS Safari presents itself as a Mac, but one with touch. */
function isIos(): boolean {
  return (
    /iPhone|iPad/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}
