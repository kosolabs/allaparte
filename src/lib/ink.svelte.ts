import { SvelteSet } from "svelte/reactivity";
import type * as Y from "yjs";
import { docSubscriber } from "./doc-subscriber.js";
import type { InkAnchor, InkPlacement, PagePoint } from "./ink-placement.js";

/** Sizes are stroke widths in staff spaces. */
export const BRUSHES = {
  red: { size: 0.35, thinning: 0.6 },
  pencil: { size: 0.3, thinning: 0.6 },
  white: { size: 1.5, thinning: 0.2 },
};
export type Brush = keyof typeof BRUSHES;

/** A pen sample in staff spaces from its group's origin, and its pressure. */
export type InkPoint = [x: number, y: number, pressure: number];

export interface InkStroke {
  brush: Brush;
  points: InkPoint[];
}

/** Strokes that move together, such as a word written across a barline. */
export interface InkGroup {
  anchor: InkAnchor;
  strokes: InkStroke[];
}

export type InkTool = Brush | "eraser";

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
/** Staff spaces from the eraser that a stroke is erased at. */
const ERASER_REACH = 1;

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

/** One musician's ink on one piece, shared with their other devices. */
export class Ink {
  groups = $state<InkGroup[]>([]);
  #tool = $state<InkTool>("red");
  #previousTool: InkTool = "eraser";
  /** Earlier states to undo to, oldest first. */
  #past = $state.raw<InkGroup[][]>([]);
  /** Undone states to redo, newest last. */
  #future = $state.raw<InkGroup[][]>([]);
  /** Strokes the eraser has touched, removed when it lifts. */
  #erasing = new SvelteSet<InkStroke>();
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

  get tool() {
    return this.#tool;
  }

  set tool(tool: InkTool) {
    if (tool === this.#tool) return;
    this.#previousTool = this.#tool;
    this.#tool = tool;
  }

  get canUndo() {
    return this.#past.length > 0;
  }

  get canRedo() {
    return this.#future.length > 0;
  }

  isErasing(stroke: InkStroke) {
    return this.#erasing.has(stroke);
  }

  /** Switches to the eraser, or from it back to the pen used before. */
  toggleEraser() {
    if (this.tool === "eraser") this.switchToPrevious();
    else this.tool = "eraser";
  }

  switchToPrevious() {
    this.tool = this.#previousTool;
  }

  /** The pen touched down. `time` is in milliseconds. */
  down(
    placement: InkPlacement,
    point: PagePoint,
    pressure: number,
    time: number,
  ) {
    const brush = this.tool;
    if (brush === "eraser") {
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
    group.strokes.push({ brush, points: [] });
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
    }
  }

  #removeErased() {
    this.#remember();
    for (const group of this.groups) {
      group.strokes = group.strokes.filter((s) => !this.#erasing.has(s));
    }
    this.groups = this.groups.filter((group) => group.strokes.length > 0);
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
