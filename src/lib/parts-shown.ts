import { partShowsChordSymbols } from "#viritura/core/model/chordSymbolVisibility.ts";
import type { Part as CorePart } from "#viritura/core/model/part.ts";
import { computeMultimeasureRests } from "#viritura/musicxml/convert/multimeasureRests.ts";
import type { MnxGlobalMeasure, MnxPart } from "#viritura/musicxml";
import type { Json } from "./json.js";

export interface Part {
  id: string;
  name: string;
  /** Entries ticked along with the part when it's chosen from the full score. */
  comesWith?: string[];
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
/** Ends the ID of a part's tablature entry. */
const TAB = " tab";
const READER_LAYOUT = "allaparte-reader";
const MIN_REST_RUN = 2;

/**
 * The entries of the parts list: the score's parts, with like-named parts
 * numbered as the engine labels them, each part's tablature just after it,
 * and Chords before the first part the file shows them on.
 */
export function partsOf(mnx: Json): Part[] {
  const chords = hasChords(mnx);
  const named = (mnx.parts as MnxPart[]).map((part, index) => ({
    part,
    name: part.name ?? `Part ${index + 1}`,
  }));
  const entries = named.flatMap(({ part, name }): Part[] => {
    const alike = named.filter((other) => other.name === name);
    const number = alike.findIndex((other) => other.part === part) + 1;
    const label = alike.length === 1 ? name : `${name} ${number}`;
    const tab = hasTab(part)
      ? [{ id: `${part.id}${TAB}`, name: `${label} tab` }]
      : [];
    const comesWith = [
      ...(chords && showsChords(part) ? [CHORDS] : []),
      ...tab.map((entry) => entry.id),
    ];
    return [{ id: part.id, name: label, comesWith }, ...tab];
  });
  if (!chords) return entries;
  const first = entries.findIndex((entry) => entry.comesWith?.includes(CHORDS));
  return entries.toSpliced(Math.max(0, first), 0, {
    id: CHORDS,
    name: "Chords",
  });
}

/** The part an entry draws: a tablature entry's part, or the entry itself. */
function partOf(entry: string): string {
  return entry.endsWith(TAB) ? entry.slice(0, -TAB.length) : entry;
}

function hasTab(part: MnxPart): boolean {
  return containsTab(part.measures);
}

/** Notes are the only things in a part that carry `tab`. */
function containsTab(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsTab);
  if (typeof value !== "object" || value === null) return false;
  return "tab" in value || Object.values(value).some(containsTab);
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

/** A part's entry chosen on its own, with what the file shows along with it. */
export function partAlone(part: Part): readonly string[] {
  return [...(part.comesWith ?? []), part.id];
}

/**
 * The entries whose names the musician prefers, in their order of preference,
 * or the full score when none of them draws a staff.
 */
export function preferredParts(
  parts: Part[],
  preferred: readonly string[],
): PartsShown {
  const ids = preferred.flatMap((name) =>
    parts.filter((part) => part.name === name).map((part) => part.id),
  );
  return ids.some((id) => id !== CHORDS) ? ids : FULL_SCORE;
}

/**
 * The score with a single score showing only the given parts, top to bottom
 * in the order given. The full score keeps the order of the file's first
 * layout.
 */
export function showParts(mnx: Json, shown: PartsShown): Json {
  const fullScore = shown === FULL_SCORE;
  const parts = (mnx.parts as MnxPart[]).filter(
    (part) => fullScore || shown.some((entry) => partOf(entry) === part.id),
  );
  const tabbed = new Set(
    (mnx.parts as MnxPart[]).filter(hasTab).map((part) => part.id),
  );
  const layouts = mnx.layouts as Json[];
  const fileContent = layouts[0]!.content as Json[];
  const content = fullScore
    ? arrange(fileContent, [...new Set(sourceParts(fileContent))], new Set())
    : arrange(fileContent, shown, tabbed);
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
  const shownParts = shown.map(partOf).filter((id) => ids.has(id));
  const below = shown
    .slice(chords + 1)
    .map(partOf)
    .find((id) => ids.has(id));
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
  const score = (mnx.scores as Json[] | undefined)?.find((candidate) =>
    showsOnlyPart(candidate.layout),
  );
  return (
    (score?.name as string | undefined) ??
    partsOf(mnx).find((candidate) => candidate.id === part.id)!.name
  );
}

/**
 * The given entries' staves in the given order. A part's own staves move
 * together with their group, such as a piano's brace. A group of several
 * parts stays wherever its shown parts are next to each other. A part with
 * tablature shows its notation through its own entry and its tablature
 * through its tablature entry, paired on one staff when the tablature comes
 * just after the notation.
 */
function arrange(
  content: Json[],
  order: readonly string[],
  tabbed: Set<string>,
): Json[] {
  const items = new Map<string, Json[]>();
  const groups: Json[] = [];
  collectParts(content, new Set(order.map(partOf)), items, groups);
  const drawn = order.filter((entry) => items.has(partOf(entry)));
  const paired = (i: number) => {
    const part = drawn[i];
    return part !== undefined && drawn[i + 1] === `${part}${TAB}`;
  };
  let arranged = drawn.flatMap((entry, i) => {
    const part = partOf(entry);
    if (entry !== part && paired(i - 1)) return [];
    const tablature = entry !== part ? "tab" : paired(i) ? "both" : "notation";
    return items.get(part)!.map((item) => ({
      item: tabbed.has(part) ? withTablature(item, tablature) : item,
      parts: new Set([part]),
    }));
  });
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

function withTablature(item: Json, tablature: string): Json {
  if (item.type === "group") {
    const content = (item.content as Json[]).map((staff) =>
      withTablature(staff, tablature),
    );
    return { ...item, content };
  }
  const x = (item._x ?? {}) as { viritura?: Json };
  return { ...item, _x: { ...x, viritura: { ...x.viritura, tablature } } };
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
