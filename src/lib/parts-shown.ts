import { computeMultimeasureRests } from "#viritura/musicxml/convert/multimeasureRests.ts";
import type { MnxGlobalMeasure, MnxPart } from "#viritura/musicxml";
import type { Json } from "./json.js";

export interface Part {
  id: string;
  name: string;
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
  const score = (mnx.scores as Json[] | undefined)?.find((candidate) =>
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
