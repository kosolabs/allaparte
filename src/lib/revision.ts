import type { Json } from "./json.js";

/** A new version of a piece's score, and how it differs from the current one. */
export interface Revision {
  /** The new score, keeping the current part IDs of parts with the same name. */
  mnx: Json;
  added: number;
  /**
   * Each bar the revision removes, and the bar its ink moves to: the closest
   * one before it that the revision keeps, or after it if there's none.
   */
  removedBars: Map<string, string>;
}

/**
 * Bars and parts keep their IDs from one revision to the next, so ink and
 * each musician's choice of parts stay with them.
 */
export function revise(current: Json, next: Json): Revision {
  const before = barIds(current);
  const after = new Set(barIds(next));
  const kept = before.filter((id) => after.has(id));
  if (kept.length === 0) {
    throw new Error(
      "None of its bars are in this piece. Export the piece's own MuseScore file with pnpm export:musescore.",
    );
  }
  const removedBars = new Map<string, string>();
  before.forEach((id, index) => {
    if (after.has(id)) return;
    const earlier = before.slice(0, index).findLast((id) => after.has(id));
    const later = before.slice(index).find((id) => after.has(id));
    removedBars.set(id, (earlier ?? later)!);
  });
  return {
    mnx: withPartIds(next, current),
    added: after.size - kept.length,
    removedBars,
  };
}

/**
 * The bar that ink on `id` belongs on now: `id` itself, or where its ink
 * moved when a revision removed it.
 */
export function barNow(
  id: string,
  removedBars: ReadonlyMap<string, string>,
  exists: (id: string) => boolean,
): string {
  // Two devices revising at once could leave removed bars pointing at each
  // other, so the chain is followed no further than it can be long.
  let bar = id;
  for (let step = 0; step < removedBars.size && !exists(bar); step++) {
    bar = removedBars.get(bar) ?? bar;
  }
  return bar;
}

/**
 * Whether two pieces' bars, by ID, look like versions of one piece: at least
 * half the bars of the shorter are in the other.
 */
export function areVersions(
  bars: readonly string[],
  others: readonly string[],
): boolean {
  const [shorter, longer] =
    bars.length <= others.length ? [bars, others] : [others, bars];
  const inLonger = new Set(longer);
  const shared = shorter.filter((id) => inLonger.has(id)).length;
  return shorter.length > 0 && shared * 2 >= shorter.length;
}

/**
 * Where what's anchored to the bars and parts of `from` belongs on `to`,
 * another version of the piece: on the same bar, or the closest one before it
 * that `to` has, and on the part with the same name.
 */
export function correspondence({ mnx, removedBars }: Revision, to: Json) {
  const toPart = new Map(
    parts(mnx).map((part, index) => [part.id, parts(to)[index].id]),
  );
  return {
    bar: (id: string) => removedBars.get(id) ?? id,
    part: (id: string) => toPart.get(id) ?? id,
  };
}

/** What a revision changes, in a sentence or two. */
export function describeRevision({ added, removedBars }: Revision): string {
  const bars = (count: number) => `${count} bar${count === 1 ? "" : "s"}`;
  const changes = [
    added && `${bars(added)} added`,
    removedBars.size && `${bars(removedBars.size)} removed`,
  ].filter(Boolean);
  if (changes.length === 0) return "No bars are added or removed.";
  const moves = removedBars.size
    ? " Ink on a removed bar moves to the bar before it."
    : "";
  return `${changes.join(", ")}.${moves}`;
}

export function barIds(mnx: Json): string[] {
  const global = mnx.global as { measures: { id: string }[] };
  return global.measures.map((measure) => measure.id);
}

interface Part {
  id: string;
  name?: string;
}

function parts(mnx: Json) {
  return mnx.parts as Part[];
}

/**
 * `next` with the IDs of `current`'s parts, matched by name in order. A new
 * part gets an ID no current part has, so it doesn't take a removed part's
 * ink.
 */
function withPartIds(next: Json, current: Json): Json {
  const unmatched = [...parts(current)];
  const taken = new Set(unmatched.map((part) => part.id));
  const renamed = new Map<string, string>();
  for (const part of parts(next)) {
    const match = unmatched.findIndex(({ name }) => name === part.name);
    if (match >= 0) {
      renamed.set(part.id, unmatched.splice(match, 1)[0].id);
    } else {
      let number = taken.size + 1;
      while (taken.has(`P${number}`)) number++;
      taken.add(`P${number}`);
      renamed.set(part.id, `P${number}`);
    }
  }
  const mnx: Json = JSON.parse(JSON.stringify(next), (key, value) =>
    key === "part" ? (renamed.get(value) ?? value) : value,
  );
  for (const part of parts(mnx)) part.id = renamed.get(part.id)!;
  return mnx;
}
