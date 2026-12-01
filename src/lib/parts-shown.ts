import { computeMultimeasureRests } from "#viritura/musicxml/convert/multimeasureRests.ts";
import type { MnxGlobalMeasure, MnxPart } from "#viritura/musicxml";
import type { Json } from "./json.js";

export interface Part {
  id: string;
  name: string;
}

/** Every part in concert pitch, or the chosen parts in written pitch. */
export type PartsShown = typeof FULL_SCORE | readonly string[];

interface MultimeasureRest {
  start: string;
  duration: number;
}

export const FULL_SCORE = "full score";
const READER_LAYOUT = "allaparte-reader";
const MIN_REST_RUN = 2;

/** The score's parts, with like-named parts numbered as the engine labels them. */
export function partsOf(mnx: Json): Part[] {
  const parts = mnx.parts as MnxPart[];
  const names = parts.map((part, index) => part.name ?? `Part ${index + 1}`);
  const numbers = new Map<string, number>();
  return parts.map((part, index) => {
    const name = names[index]!;
    if (names.indexOf(name) === names.lastIndexOf(name)) {
      return { id: part.id ?? "", name };
    }
    const number = (numbers.get(name) ?? 0) + 1;
    numbers.set(name, number);
    return { id: part.id ?? "", name: `${name} ${number}` };
  });
}

/**
 * The score with a single score showing only the given parts. Staves keep the
 * order, brackets and braces of the file's first layout.
 */
export function showParts(mnx: Json, shown: PartsShown): Json {
  const fullScore = shown === FULL_SCORE;
  const parts = (mnx.parts as MnxPart[]).filter(
    (part) => fullScore || shown.includes(part.id ?? ""),
  );
  const partIds = new Set(parts.map((part) => part.id ?? ""));
  const layouts = mnx.layouts as Json[];
  const content = keepParts(layouts[0]!.content as Json[], partIds);
  const measures = (mnx.global as { measures: MnxGlobalMeasure[] }).measures;
  return {
    ...mnx,
    layouts: [...layouts, { id: READER_LAYOUT, content }],
    scores: [
      {
        ...header(mnx, parts),
        layout: READER_LAYOUT,
        useWritten: !fullScore,
        multimeasureRests: sharedRests(parts, measures),
      },
    ],
  };
}

/**
 * The engine heads the page with the score's name when it shows some of the
 * parts. One part is headed with its name; several are marked as a score,
 * which has no header.
 */
function header(mnx: Json, parts: MnxPart[]): Json {
  if (parts.length === 1) return { name: partName(mnx, parts[0]!) };
  return { name: "Reader", _x: { viritura: { pageSetupRole: "score" } } };
}

/** The file's name for the score of this part alone, else its menu name. */
function partName(mnx: Json, part: MnxPart): string {
  const layouts = mnx.layouts as Json[];
  const showsOnlyPart = (layoutId: unknown) => {
    const layout = layouts.find((candidate) => candidate.id === layoutId);
    return (
      layout !== undefined &&
      sourceParts(layout.content as Json[]).every((id) => id === part.id)
    );
  };
  const score = (mnx.scores as Json[]).find((candidate) =>
    showsOnlyPart(candidate.layout),
  );
  return (
    (score?.name as string | undefined) ??
    partsOf(mnx).find((candidate) => candidate.id === part.id)!.name
  );
}

function keepParts(content: Json[], partIds: Set<string>): Json[] {
  return content.flatMap((item) => {
    if (item.type === "group") {
      const kept = keepParts(item.content as Json[], partIds);
      return kept.length > 0 ? [labelOnce({ ...item, content: kept })] : [];
    }
    const sources = item.sources as { part: string }[];
    return sources.some((source) => partIds.has(source.part)) ? [item] : [];
  });
}

/**
 * Without the group's label, the engine labels a part's staves once, centred
 * on the brace, instead of the group and each staff all showing the name.
 */
function labelOnce(group: Json): Json {
  if (new Set(sourceParts(group.content as Json[])).size > 1) return group;
  const { label: _, ...unlabelled } = group;
  return unlabelled;
}

function sourceParts(content: Json[]): string[] {
  return content.flatMap((item) =>
    item.type === "group"
      ? sourceParts(item.content as Json[])
      : (item.sources as { part: string }[]).map((source) => source.part),
  );
}

/** Multimeasure rests where every part rests, broken wherever any part's are. */
function sharedRests(
  parts: MnxPart[],
  measures: MnxGlobalMeasure[],
): MultimeasureRest[] {
  const runs = parts.map((part) =>
    runPerMeasure(computeMultimeasureRests(part, measures), measures),
  );
  const resting = (i: number) => runs.every((run) => run[i] !== undefined);
  const continues = (i: number) =>
    resting(i) && runs.every((run) => run[i] === run[i - 1]);

  const rests: MultimeasureRest[] = [];
  let start = -1;
  for (let i = 0; i <= measures.length; i++) {
    if (start >= 0 && i < measures.length && continues(i)) continue;
    const id = measures[start]?.id;
    if (start >= 0 && id && i - start >= MIN_REST_RUN) {
      rests.push({ start: id, duration: i - start });
    }
    start = i < measures.length && resting(i) ? i : -1;
  }
  return rests;
}

/** For each measure, the index of the rest run it belongs to, if any. */
function runPerMeasure(
  rests: MultimeasureRest[],
  measures: MnxGlobalMeasure[],
): (number | undefined)[] {
  const run: (number | undefined)[] = [];
  rests.forEach((rest, index) => {
    const first = measures.findIndex((measure) => measure.id === rest.start);
    for (let i = first; i < first + rest.duration; i++) run[i] = index;
  });
  return run;
}
