import type { DisplayList, Engine, MeasureGeometry } from "#viritura/engine";
import { barNow } from "./revision.js";

/** Where a group of ink strokes is pinned to the music. */
export interface InkAnchor {
  measureId: string;
  partId: string;
  /** Which of the part's staves, counting from the top. */
  staff: number;
  /** Quarter-note beats from the start of the bar. */
  beat: number;
}

/** A point on a page of a layout, in layout units. */
export interface PagePoint {
  page: number;
  x: number;
  y: number;
}

/** Maps ink anchors to and from one layout of the score. */
export interface InkPlacement {
  /** Layout units per staff space. */
  readonly spatium: number;
  /** Pins a point to the closest staff on its page. */
  anchorNear(point: PagePoint): InkAnchor | undefined;
  /** The top staff line at the anchor's beat, or nothing if it isn't shown. */
  origin(anchor: InkAnchor): PagePoint | undefined;
}

export function inkPlacement(
  engine: Engine,
  layout: DisplayList,
  spatium: number,
  removedBars: ReadonlyMap<string, string>,
): InkPlacement {
  const measures = engine.measures(layout);
  const bars = new Set(measures.map((m) => m.measureId));
  const staves = Map.groupBy(measures, staffKey);
  for (const list of staves.values()) {
    list.sort((a, b) => a.staffIndex - b.staffIndex);
  }

  // canvasToBeat counts beats from the start of the piece.
  function barStart(bar: MeasureGeometry) {
    const earlier = new Map<number, number>();
    for (const m of measures) {
      if (m.partId === bar.partId && m.index < bar.index) {
        earlier.set(m.index, m.totalBeats);
      }
    }
    return [...earlier.values()].reduce((sum, beats) => sum + beats, 0);
  }

  return {
    spatium,

    anchorNear(point) {
      const staff = closest(
        measures.filter((m) => m.page === point.page && m.measureId),
        point,
      );
      if (!staff) return;
      const x = Math.min(Math.max(point.x, staff.x), staff.x + staff.width);
      const y = staff.y + staff.height / 2;
      const hit = engine.canvasToBeat(layout, point.page, x, y);
      if (!hit) return;
      return {
        measureId: staff.measureId!,
        partId: staff.partId,
        staff: staves.get(staffKey(staff))!.indexOf(staff),
        beat: hit.beat - barStart(staff),
      };
    },

    origin(anchor) {
      const measureId = barNow(anchor.measureId, removedBars, (id) =>
        bars.has(id),
      );
      const staff = staves.get(staffKey({ ...anchor, measureId }))?.[
        anchor.staff
      ];
      if (!staff) return;
      const at = engine.positionToCanvas(layout, {
        measureIndex: staff.index,
        beat: anchor.beat,
        partId: anchor.partId,
      });
      if (at) return { page: staff.page, x: at.x, y: staff.y };
    },
  };
}

function staffKey({
  measureId,
  partId,
}: {
  measureId?: string;
  partId: string;
}) {
  return `${measureId} ${partId}`;
}

function closest(staves: MeasureGeometry[], { x, y }: PagePoint) {
  const distance = (m: MeasureGeometry) =>
    Math.hypot(
      Math.max(m.x - x, 0, x - m.x - m.width),
      Math.max(m.y - y, 0, y - m.y - m.height),
    );
  return staves.reduce<MeasureGeometry | undefined>(
    (best, m) => (!best || distance(m) < distance(best) ? m : best),
    undefined,
  );
}
