import { createContext } from "svelte";
import type { Library } from "./library.js";
import type { Member } from "./members.js";

/** The ensemble open on this device, and who is using it. */
export interface EnsembleSession {
  readonly id: string;
  readonly name: string;
  readonly library: Library;
  /** Your library, which is `library` itself when it's open. */
  readonly yours: Library;
  readonly member: Member;
}

export const [getEnsembleSession, setEnsembleSession] =
  createContext<EnsembleSession>();
