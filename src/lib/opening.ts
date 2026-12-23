import type { Json } from "./json.js";

export interface Tempo {
  bpm: number;
  /** The note that beats it. */
  value: { base: string; dots?: number };
}

/** How a piece starts, to tell which pieces go well together. */
export interface Opening {
  tempo?: Tempo;
  time?: { count: number; unit: number };
  /** Sharps in the key signature, or flats if negative, in concert pitch. */
  fifths?: number;
}

interface Measure {
  tempos?: Partial<Tempo>[];
  time?: { count: number; unit: number };
  key?: { fifths: number; _x?: { viritura?: { atonal?: boolean } } };
  /** Viritura keeps the tempos here when any of them has no metronome mark. */
  _x?: { viritura?: { tempos?: Partial<Tempo>[] } };
}

export function openingOf(mnx: Json): Opening {
  const { measures } = mnx.global as { measures: Measure[] };
  // The first bar can be a pickup, with the tempo on the one after it.
  const start = measures.slice(0, 2);
  const tempo = start
    .flatMap(({ tempos, _x }) => _x?.viritura?.tempos ?? tempos ?? [])
    .find((tempo): tempo is Tempo => !!tempo.bpm && !!tempo.value);
  const time = start.find((measure) => measure.time)?.time;
  const key = start.find((measure) => measure.key)?.key;
  return {
    ...(tempo && { tempo: { bpm: tempo.bpm, value: tempo.value } }),
    ...(time && { time: { count: time.count, unit: time.unit } }),
    ...(key && !key._x?.viritura?.atonal && { fifths: key.fifths }),
  };
}

/** A key signature as its number of sharps or flats, such as 3♯. */
export function keySignature(fifths: number): string {
  if (fifths === 0) return "♮";
  return `${Math.abs(fifths)}${fifths > 0 ? "♯" : "♭"}`;
}
