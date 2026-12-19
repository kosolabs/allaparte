import { importScore } from "./import-score.js";
import type { Library, Piece } from "./library.js";
import type { Revision } from "./revision.js";

export interface ImportReport {
  file: string;
  error?: string;
  /** What the musician should know about a file that was imported. */
  messages: string[];
  /** The piece the file is identical to, which it left as it was. */
  existing?: Piece;
}

/** For a file that looks like another version of a piece already there. */
export type ImportChoice = "update" | "new" | undefined;

const NO_BAR_IDS =
  "MusicXML has no bar IDs, so a later version won't be recognized and ink won't follow it. For a MuseScore score, import the MNX that pnpm export:musescore writes.";

/** Adds score files to a library, reporting what went wrong with each. */
export class Importer {
  readonly #library: Library;
  readonly #ask: (piece: Piece, revision: Revision) => Promise<ImportChoice>;
  importing = $state(false);
  reports = $state.raw<ImportReport[]>([]);

  constructor(
    library: Library,
    ask: (piece: Piece, revision: Revision) => Promise<ImportChoice>,
  ) {
    this.#library = library;
    this.#ask = ask;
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
      const { mnx, diagnostics, bars } = await importScore(file);
      const messages = [
        ...(bars ? [] : [NO_BAR_IDS]),
        ...diagnostics.map(
          ({ severity, message }) => `${severity}: ${message}`,
        ),
      ];
      const version = bars && this.#library.versionOf(bars);
      if (version) {
        let choice: ImportChoice | "same" = "same";
        const confirm = async (revision: Revision) => {
          choice = await this.#ask(version, revision);
          return choice === "update";
        };
        await this.#library.update(version.id, mnx, confirm, bars);
        if (choice === "same")
          return { file: file.name, messages: [], existing: version };
        if (choice === "update") return { file: file.name, messages };
        if (choice === undefined) return { file: file.name, messages: [] };
      }
      await this.#library.add(mnx, file.name.replace(/\.[^.]+$/, ""), bars);
      return { file: file.name, messages };
    } catch (cause) {
      console.error(`Importing ${file.name} failed`, cause);
      return { file: file.name, error: String(cause), messages: [] };
    }
  }
}
