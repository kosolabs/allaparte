import { partShowsChordSymbols } from "#viritura/core/model/chordSymbolVisibility.ts";
import type { Part as CorePart } from "#viritura/core/model/part.ts";
import { computeMultimeasureRests } from "#viritura/musicxml/convert/multimeasureRests.ts";
import type { MnxGlobalMeasure, MnxPart } from "#viritura/musicxml";
import type { Json } from "./json.js";

export interface Part {
  id: string;
  name: string;
  /** The file shows chord symbols on this part. */
  showsChords?: boolean;
}

/** Every part in concert pitch, or the chosen parts in written pitch. */
export type PartsShown = typeof FULL_SCORE | readonly string[];

/** Staves or a group, and the parts they show. */
interface Arranged {
  item: Json;
  parts: Set<string>;
}

interface MultimeasureRest {
  start: string;
  duration: number;
}

export const FULL_SCORE = "full score";
/** The chord symbols' entry in the parts list. No part's ID has a space. */
export const CHORDS = "chord symbols";
const READER_LAYOUT = "allaparte-reader";
const MIN_REST_RUN = 2;

/**
 * The score's parts, with like-named parts numbered as the engine labels
 * them, and Chords before the first part the file shows them on, if the score
 * has any.
 */
export function partsOf(mnx: Json): Part[] {
  const parts: Part[] = (mnx.parts as MnxPart[]).map((part, index) => ({
    id: part.id ?? "",
    name: part.name ?? `Part ${index + 1}`,
    showsChords: showsChords(part),
  }));
  const numbered = parts.map((part) => {
    const alike = parts.filter(({ name }) => name === part.name);
    if (alike.length === 1) return part;
    return { ...part, name: `${part.name} ${alike.indexOf(part) + 1}` };
  });
  if (!hasChords(mnx)) return numbered;
  const first = Math.max(
    0,
    numbered.findIndex((part) => part.showsChords),
  );
  return numbered.toSpliced(first, 0, { id: CHORDS, name: "Chords" });
}

/** Viritura's rule, given the part as its model holds it. */
function showsChords(part: MnxPart): boolean {
  const chordSymbolVisibility = part._x?.viritura?.chordSymbolVisibility;
  return partShowsChordSymbols({ ...part, chordSymbolVisibility } as CorePart);
}

function hasChords(mnx: Json): boolean {
  const measures = (mnx.global as { measures: MnxGlobalMeasure[] }).measures;
  return measures.some(changesChord);
}

/** Whether a visible chord symbol starts in the measure. */
function changesChord(measure: MnxGlobalMeasure): boolean {
  const viritura = (measure as Json)._x as
    { viritura?: { chordSymbols?: { hide?: boolean }[] } } | undefined;
  return (viritura?.viritura?.chordSymbols ?? []).some((chord) => !chord.hide);
}

/**
 * Every part in the musician's order, which doesn't change when they show or
 * hide one: the saved order, then any other parts shown, then the rest in the
 * file's order.
 */
export function arrangeParts(
  parts: Part[],
  shown: PartsShown,
  order: readonly string[],
): Part[] {
  const chosen = shown === FULL_SCORE ? [] : shown;
  const ids = new Set([...order, ...chosen, ...parts.map((part) => part.id)]);
  return [...ids].flatMap((id) => parts.filter((part) => part.id === id));
}

/**
 * The score with a single score showing only the given parts, top to bottom
 * in the order given. The full score keeps the order of the file's first
 * layout.
 */
export function showParts(mnx: Json, shown: PartsShown): Json {
  const fullScore = shown === FULL_SCORE;
  const parts = (mnx.parts as MnxPart[]).filter(
    (part) => fullScore || shown.includes(part.id ?? ""),
  );
  const layouts = mnx.layouts as Json[];
  const fileContent = layouts[0]!.content as Json[];
  const order = fullScore ? [...new Set(sourceParts(fileContent))] : shown;
  const content = arrange(fileContent, order);
  const measures = (mnx.global as { measures: MnxGlobalMeasure[] }).measures;
  const chordsShown = !fullScore && shown.includes(CHORDS);
  return {
    ...mnx,
    parts: fullScore ? mnx.parts : placeChords(mnx, shown),
    layouts: [...layouts, { id: READER_LAYOUT, content }],
    scores: [
      {
        ...header(mnx, parts),
        layout: READER_LAYOUT,
        useWritten: !fullScore,
        multimeasureRests: sharedRests(parts, measures, chordsShown),
      },
    ],
  };
}

/**
 * The parts with chord symbols shown only on the part just below Chords, or
 * on the last part when none is below it.
 */
function placeChords(mnx: Json, shown: readonly string[]): Json[] {
  const parts = mnx.parts as Json[];
  const ids = new Set(parts.map((part) => part.id));
  const chords = shown.indexOf(CHORDS);
  const shownParts = shown.filter((id) => ids.has(id));
  const below = shown.slice(chords + 1).find((id) => ids.has(id));
  const target = chords < 0 ? undefined : (below ?? shownParts.at(-1));
  return parts.map((part) => {
    const x = (part._x ?? {}) as { viritura?: Json };
    const chordSymbolVisibility = part.id === target ? "show" : "hide";
    return {
      ...part,
      _x: { ...x, viritura: { ...x.viritura, chordSymbolVisibility } },
    };
  });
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

/**
 * The given parts' staves in the given order. A part's own staves move
 * together with their group, such as a piano's brace. A group of several
 * parts stays wherever its shown parts are next to each other.
 */
function arrange(content: Json[], order: readonly string[]): Json[] {
  const items = new Map<string, Json[]>();
  const groups: Json[] = [];
  collectParts(content, new Set(order), items, groups);
  let arranged = order.flatMap((part) =>
    (items.get(part) ?? []).map((item) => ({ item, parts: new Set([part]) })),
  );
  for (const group of groups) arranged = regroup(arranged, group);
  return arranged.map(({ item }) => item);
}

/**
 * Sorts the shown parts' staves and single-part groups by part, and lists
 * the groups of several parts, inner groups before the groups around them.
 */
function collectParts(
  content: Json[],
  shown: Set<string>,
  items: Map<string, Json[]>,
  groups: Json[],
) {
  for (const item of content) {
    const parts = new Set(item.type === "group" ? sourceParts([item]) : []);
    if (item.type === "group" && parts.size > 1) {
      collectParts(item.content as Json[], shown, items, groups);
      groups.push(item);
      continue;
    }
    const part =
      item.type === "group" ? [...parts][0] : shownSource(item, shown);
    if (part === undefined || !shown.has(part)) continue;
    const kept = item.type === "group" ? labelOnce(item) : item;
    items.set(part, [...(items.get(part) ?? []), kept]);
  }
}

/** The part a staff is listed under: its first shown source. */
function shownSource(staff: Json, shown: Set<string>): string | undefined {
  const sources = staff.sources as { part: string }[];
  return sources.find((source) => shown.has(source.part))?.part;
}

/** The arranged items with the group around its parts, if they're adjacent. */
function regroup(arranged: Arranged[], group: Json): Arranged[] {
  const groupParts = new Set(sourceParts(group.content as Json[]));
  const inGroup = arranged.map(({ parts }) =>
    [...parts].some((part) => groupParts.has(part)),
  );
  const first = inGroup.indexOf(true);
  const last = inGroup.lastIndexOf(true);
  if (first < 0) return arranged;
  const run = arranged.slice(first, last + 1);
  const fits = run.every(({ parts }) =>
    [...parts].every((part) => groupParts.has(part)),
  );
  if (!fits) return arranged;
  const parts = new Set(run.flatMap(({ parts }) => [...parts]));
  const item = labelOnce({ ...group, content: run.map(({ item }) => item) });
  return [
    ...arranged.slice(0, first),
    { item, parts },
    ...arranged.slice(last + 1),
  ];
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

/**
 * Multimeasure rests where every part rests, broken wherever any part's are
 * and, while chords are shown, wherever the chord changes.
 */
function sharedRests(
  parts: MnxPart[],
  measures: MnxGlobalMeasure[],
  chordsShown: boolean,
): MultimeasureRest[] {
  const runs = parts.map((part) =>
    runPerMeasure(computeMultimeasureRests(part, measures), measures),
  );
  const resting = (i: number) =>
    runs.every((run) => run[i] !== undefined) &&
    !(chordsShown && changesChord(measures[i]!));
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
