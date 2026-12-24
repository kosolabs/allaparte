import { SvelteSet } from "svelte/reactivity";
import type * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";
import type { InkAnchor, InkPlacement, PagePoint } from "./ink-placement.js";

/** A pen sample in staff spaces from its group's origin, and its pressure. */
export type InkPoint = [x: number, y: number, pressure: number];

export interface InkStroke {
  points: InkPoint[];
}

export interface InkText {
  value: string;
  /**
   * The left end of the first line, halfway up it, in staff spaces from the
   * group's origin.
   */
  x: number;
  y: number;
}

/**
 * Strokes that move together, such as a word written across a barline, or
 * typed text.
 */
export interface InkGroup {
  anchor: InkAnchor;
  strokes: InkStroke[];
  text?: InkText;
}

export type InkTool = "pen" | "text" | "eraser";

/** Text being typed, kept apart from the ink until it's finished. */
export interface TextDraft {
  readonly group: InkGroup;
  value: string;
}

/** A musician's ink as others see it, in a color of its own. */
export interface MemberInk {
  id: string;
  name: string;
  color: string;
  groups: InkGroup[];
}

/** A stroke joins the last group if it starts this soon after it ends… */
const GROUP_PAUSE_MS = 1500;
/** …and this many staff spaces from it. */
const GROUP_REACH = 3;
/** Staff spaces from the eraser that a stroke or text is erased at. */
const ERASER_REACH = 1;
/** Roughly how much room typed text takes, in staff spaces. */
const LETTER_WIDTH = 1.1;
const LINE_HEIGHT = 2.75;

type Gesture =
  | { tool: "pen"; group: InkGroup; stroke: InkStroke; origin: PagePoint }
  | { tool: "eraser" };

/** The room holding a piece's annotations, everyone's under their member ID. */
export function inkRoomId(pieceId: string) {
  return `${pieceId}.ink`;
}

/**
 * Ink drawn before it was shared was kept on the device for each piece. It
 * becomes the ink of the first member to open the piece there.
 */
export function moveDeviceInk(doc: Y.Doc, memberId: string, pieceId: string) {
  const key = `allaparte.annotations.${pieceId}`;
  const stored = localStorage.getItem(key);
  if (stored === null) return;
  const ink = inkMap(doc);
  if (!ink.has(memberId)) ink.set(memberId, JSON.parse(stored));
  localStorage.removeItem(key);
}

/**
 * Adds a musician's ink on one copy of a piece to another copy's, each group
 * anchored where `place` puts it.
 */
export function copyInk(
  from: Y.Doc,
  to: Y.Doc,
  memberId: string,
  place: (anchor: InkAnchor) => InkAnchor,
) {
  const groups = inkMap(from).get(memberId);
  if (!groups?.length) return;
  const ink = inkMap(to);
  const placed = groups.map((group) => ({
    ...group,
    anchor: place(group.anchor),
  }));
  ink.set(memberId, [...(ink.get(memberId) ?? []), ...placed]);
}

/** One musician's ink on one piece, shared with their other devices. */
export class Ink {
  groups = $state<InkGroup[]>([]);
  tool = $state<InkTool>("pen");
  /** Earlier states to undo to, oldest first. */
  #past = $state.raw<InkGroup[][]>([]);
  /** Undone states to redo, newest last. */
  #future = $state.raw<InkGroup[][]>([]);
  /** The text being typed. */
  draft = $state.raw<TextDraft>();
  /** What the eraser has touched, removed when it lifts. */
  #erasing = new SvelteSet<InkStroke | InkText>();
  #gesture: Gesture | undefined;
  #lastStroke: { group: InkGroup; endedAt: number } | undefined;
  readonly #stored: Y.Map<InkGroup[]>;
  readonly #memberId: string;
  readonly #subscribe: () => void;

  constructor(doc: Y.Doc, memberId: string) {
    this.#stored = inkMap(doc);
    this.#memberId = memberId;
    this.#subscribe = docSubscriber(doc);
    this.groups = this.#load();
    this.#stored.observe(this.#changed);
  }

  /** The other musicians' ink on the piece, by member ID. */
  get others(): Record<string, InkGroup[]> {
    this.#subscribe();
    return Object.fromEntries(
      [...this.#stored].filter(([memberId]) => memberId !== this.#memberId),
    );
  }

  get canUndo() {
    return this.#past.length > 0;
  }

  get canRedo() {
    return this.#future.length > 0;
  }

  isErasing(mark: InkStroke | InkText) {
    return this.#erasing.has(mark);
  }

  toggleEraser() {
    this.tool = this.tool === "eraser" ? "pen" : "eraser";
  }

  /** The pen touched down. `time` is in milliseconds. */
  down(
    placement: InkPlacement,
    point: PagePoint,
    pressure: number,
    time: number,
  ) {
    if (this.tool === "eraser") {
      this.#gesture = { tool: "eraser" };
      this.#erase(placement, point);
      return;
    }
    const joined = this.#joinable(placement, point, time);
    const anchor = joined ? undefined : placement.anchorNear(point);
    if (!joined && !anchor) return;
    this.#remember();
    const group = joined ?? this.#add({ anchor: anchor!, strokes: [] });
    const origin = placement.origin(group.anchor)!;
    group.strokes.push({ points: [] });
    this.#gesture = {
      tool: "pen",
      group,
      stroke: group.strokes.at(-1)!,
      origin,
    };
    this.move(placement, point, pressure);
  }

  move(placement: InkPlacement, point: PagePoint, pressure: number) {
    const gesture = this.#gesture;
    if (gesture?.tool === "eraser") this.#erase(placement, point);
    if (gesture?.tool !== "pen") return;
    const { origin } = gesture;
    gesture.stroke.points.push([
      (point.x - origin.x) / placement.spatium,
      (point.y - origin.y) / placement.spatium,
      pressure,
    ]);
  }

  up(time: number) {
    const gesture = this.#gesture;
    this.#gesture = undefined;
    if (gesture?.tool === "pen") {
      this.#lastStroke = { group: gesture.group, endedAt: time };
    }
    if (this.#erasing.size > 0) this.#removeErased();
    if (gesture) this.#save();
  }

  /** Empty text at a point, to be typed. */
  newText(placement: InkPlacement, point: PagePoint): InkGroup | undefined {
    const place = placeText(placement, point);
    if (!place) return;
    const { anchor, x, y } = place;
    return { anchor, strokes: [], text: { value: "", x, y } };
  }

  startText(group: InkGroup) {
    this.draft = { group, value: group.text?.value ?? "" };
  }

  /** Keeps what was typed. Text left empty is removed. */
  finishText() {
    if (!this.draft) return;
    const { group, value: typed } = this.draft;
    this.draft = undefined;
    const value = typed.trim();
    if (!group.text || value === group.text.value) return;
    this.#remember();
    if (!value) {
      this.groups = this.groups.filter((other) => other !== group);
    } else {
      group.text.value = value;
      if (!this.groups.includes(group)) this.groups.push(group);
    }
    this.#save();
  }

  /** Moves text to a point, and pins it to the music there. */
  moveText(placement: InkPlacement, group: InkGroup, to: PagePoint) {
    const place = placeText(placement, to);
    if (!place || !group.text) return;
    this.#remember();
    const { anchor, x, y } = place;
    group.anchor = anchor;
    group.text = { ...group.text, x, y };
    this.#save();
  }

  /** The view changed, so the next stroke starts a group of its own. */
  breakGroup() {
    this.#lastStroke = undefined;
  }

  /** Removes all of this musician's ink on the piece, which undo restores. */
  clear() {
    if (this.groups.length === 0) return;
    this.#remember();
    this.#restore([]);
  }

  undo() {
    const previous = this.#past.at(-1);
    if (!previous) return;
    this.#past = this.#past.slice(0, -1);
    this.#future = [...this.#future, $state.snapshot(this.groups)];
    this.#restore(previous);
  }

  redo() {
    const next = this.#future.at(-1);
    if (!next) return;
    this.#future = this.#future.slice(0, -1);
    this.#past = [...this.#past, $state.snapshot(this.groups)];
    this.#restore(next);
  }

  #restore(groups: InkGroup[]) {
    this.groups = groups;
    this.#lastStroke = undefined;
    this.#save();
  }

  #joinable(placement: InkPlacement, point: PagePoint, time: number) {
    const last = this.#lastStroke;
    if (!last || time - last.endedAt > GROUP_PAUSE_MS) return;
    if (!this.groups.includes(last.group)) return;
    const reach = GROUP_REACH * placement.spatium;
    return distance(placement, last.group, point) <= reach
      ? last.group
      : undefined;
  }

  #add(group: InkGroup) {
    this.groups.push(group);
    return this.groups.at(-1)!;
  }

  #erase(placement: InkPlacement, point: PagePoint) {
    const reach = ERASER_REACH * placement.spatium;
    for (const group of this.groups) {
      for (const stroke of group.strokes) {
        if (
          distance(placement, { ...group, strokes: [stroke] }, point) <= reach
        ) {
          this.#erasing.add(stroke);
        }
      }
      if (group.text && distanceToText(placement, group, point) <= reach) {
        this.#erasing.add(group.text);
      }
    }
  }

  #removeErased() {
    this.#remember();
    for (const group of this.groups) {
      group.strokes = group.strokes.filter((s) => !this.#erasing.has(s));
    }
    this.groups = this.groups.filter(
      ({ strokes, text }) =>
        strokes.length > 0 || (text && !this.#erasing.has(text)),
    );
    this.#erasing.clear();
  }

  #remember() {
    this.#past = [...this.#past, $state.snapshot(this.groups)];
    this.#future = [];
  }

  #changed = (event: Y.YMapEvent<InkGroup[]>) => {
    if (event.transaction.local || !event.keysChanged.has(this.#memberId)) {
      return;
    }
    this.groups = this.#load();
    this.#lastStroke = undefined;
  };

  #load() {
    return structuredClone(this.#stored.get(this.#memberId) ?? []);
  }

  #save() {
    this.#stored.set(this.#memberId, $state.snapshot(this.groups));
  }
}

function inkMap(doc: Y.Doc) {
  return doc.getMap<InkGroup[]>("ink");
}

function placeText(placement: InkPlacement, point: PagePoint) {
  const anchor = placement.anchorNear(point);
  const origin = anchor && placement.origin(anchor);
  if (!origin) return;
  return {
    anchor,
    x: (point.x - origin.x) / placement.spatium,
    y: (point.y - origin.y) / placement.spatium,
  };
}

/** Layout units from a point to a group's text, going by its likely size. */
function distanceToText(
  placement: InkPlacement,
  { anchor, text }: InkGroup,
  point: PagePoint,
) {
  const origin = placement.origin(anchor);
  if (!text || origin?.page !== point.page) return Infinity;
  const { spatium } = placement;
  const lines = text.value.split("\n");
  const width = Math.max(...lines.map((line) => line.length)) * LETTER_WIDTH;
  const right = (point.x - origin.x) / spatium - text.x;
  const down = (point.y - origin.y) / spatium - text.y;
  const height = (lines.length - 1) * LINE_HEIGHT;
  return (
    spatium *
    Math.hypot(
      Math.max(-right, 0, right - width),
      Math.max(-down, 0, down - height),
    )
  );
}

/** Layout units from a point to the closest sample of a group. */
function distance(placement: InkPlacement, group: InkGroup, point: PagePoint) {
  const origin = placement.origin(group.anchor);
  if (origin?.page !== point.page) return Infinity;
  const { spatium } = placement;
  let closest = Infinity;
  for (const stroke of group.strokes) {
    for (const [x, y] of stroke.points) {
      closest = Math.min(
        closest,
        Math.hypot(
          origin.x + x * spatium - point.x,
          origin.y + y * spatium - point.y,
        ),
      );
    }
  }
  return closest;
}
