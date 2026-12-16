import { importScore } from "./import-score.js";
import type { Library } from "./library.js";
import type { MnxDiagnostic } from "#viritura/musicxml";

export interface ImportReport {
  file: string;
  error?: string;
  diagnostics: readonly MnxDiagnostic[];
}

/** Adds score files to a library, reporting what went wrong with each. */
export class Importer {
  readonly #library: Library;
  importing = $state(false);
  reports = $state.raw<ImportReport[]>([]);

  constructor(library: Library) {
    this.#library = library;
  }

  async add(files: Iterable<File>) {
    this.importing = true;
    this.reports = [];
    for (const file of files)
      this.reports = [...this.reports, await this.#add(file)];
    this.importing = false;
  }

  async #add(file: File): Promise<ImportReport> {
    try {
      const { mnx, diagnostics } = await importScore(file);
      await this.#library.add(mnx, file.name.replace(/\.[^.]+$/, ""));
      return { file: file.name, diagnostics };
    } catch (cause) {
      console.error(`Importing ${file.name} failed`, cause);
      return { file: file.name, error: String(cause), diagnostics: [] };
    }
  }
}
