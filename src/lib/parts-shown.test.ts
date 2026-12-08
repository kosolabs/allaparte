import { expect, test } from "vitest";
import type { Json } from "./json.js";
import {
  arrangeParts,
  CHORDS,
  FULL_SCORE,
  partsOf,
  preferredParts,
  showParts,
  type PartsShown,
} from "./parts-shown.js";

const NOTE = { duration: { base: "whole" }, notes: [{ pitch: { step: "C" } }] };
const REST = { duration: { base: "whole" }, rest: {} };

function part(id: string, name: string | undefined, bars: string) {
  const measures = [...bars].map((bar) => ({
    sequences: [{ content: [bar === "x" ? NOTE : REST] }],
  }));
  return { id, name, measures };
}

function staff(part: string, staff?: number) {
  return { type: "staff", sources: [{ part, staff }] };
}

function score(bars: Record<string, string>): Json {
  const length = Object.values(bars)[0]!.length;
  return {
    mnx: { version: 1 },
    global: {
      measures: Array.from({ length }, (_, i) => ({ id: `m${i}` })),
    },
    parts: [
      part("clarinet", "Clarinet in B♭", bars.clarinet!),
      part("voice", "Voice", bars.voice!),
      part("piano", undefined, bars.piano!),
    ],
    layouts: [
      {
        id: "full-score",
        content: [
          staff("clarinet"),
          staff("voice"),
          {
            type: "group",
            symbol: "brace",
            label: "Piano",
            content: [staff("piano", 1), staff("piano", 2)],
          },
        ],
      },
    ],
    scores: [{ name: "Full score", layout: "full-score" }],
  };
}

/** The score with chords in the given bars, shown in the file on the piano. */
function withChords(mnx: Json, bars: string): Json {
  const measures = (mnx.global as { measures: Json[] }).measures;
  [...bars].forEach((bar, i) => {
    if (bar === "-") return;
    const hide = bar === "h" || undefined;
    measures[i]!._x = { viritura: { chordSymbols: [{ position: {}, hide }] } };
  });
  const piano = (mnx.parts as Json[])[2]!;
  piano._x = { viritura: { chordSymbolVisibility: "show" } };
  return mnx;
}

/** The score with tablature on the voice, as if it were a guitar. */
function withTab(mnx: Json): Json {
  const voice = (mnx.parts as Json[])[1]!;
  voice.measures = [
    { sequences: [{ content: [{ ...NOTE, notes: [{ tab: { fret: 3 } }] }] }] },
  ];
  return mnx;
}

const tablature = (staff: Json) =>
  (staff._x as { viritura?: Json } | undefined)?.viritura?.tablature;

const chordsShownOn = (mnx: Json) =>
  (mnx.parts as Json[])
    .filter((part) => {
      const x = part._x as { viritura?: Json } | undefined;
      return x?.viritura?.chordSymbolVisibility === "show";
    })
    .map((part) => part.id);

const readerScore = (mnx: Json) => (mnx.scores as Json[])[0]!;
const readerLayout = (mnx: Json) => (mnx.layouts as Json[]).at(-1)!;

test("every part is listed, named or numbered", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  expect(partsOf(mnx)).toEqual([
    { id: "clarinet", name: "Clarinet in B♭", comesWith: [] },
    { id: "voice", name: "Voice", comesWith: [] },
    { id: "piano", name: "Part 3", comesWith: [] },
  ]);
});

test("like-named parts are numbered", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  const parts = mnx.parts as Json[];
  parts[0]!.name = parts[2]!.name = "Bandoneon";
  expect(partsOf(mnx).map((part) => part.name)).toEqual([
    "Bandoneon 1",
    "Voice",
    "Bandoneon 2",
  ]);
});

test("parts keep their place in the musician's order whether shown or not", () => {
  const parts = partsOf(score({ clarinet: "x", voice: "x", piano: "x" }));
  const arranged = (shown: PartsShown, order: string[]) =>
    arrangeParts(parts, shown, order).map((part) => part.id);

  expect(arranged(["voice"], ["piano", "clarinet", "voice"])).toEqual([
    "piano",
    "clarinet",
    "voice",
  ]);
  expect(arranged(FULL_SCORE, ["piano", "clarinet", "voice"])).toEqual([
    "piano",
    "clarinet",
    "voice",
  ]);
});

test("without a saved order, the parts shown come first and the rest follow in the file's order", () => {
  const parts = partsOf(score({ clarinet: "x", voice: "x", piano: "x" }));
  const arranged = (shown: PartsShown, order: string[]) =>
    arrangeParts(parts, shown, order).map((part) => part.id);

  expect(arranged(["piano"], [])).toEqual(["piano", "clarinet", "voice"]);
  expect(arranged(FULL_SCORE, [])).toEqual(["clarinet", "voice", "piano"]);
  expect(arranged(FULL_SCORE, ["voice", "gone"])).toEqual([
    "voice",
    "clarinet",
    "piano",
  ]);
});

test("Chords is listed before the first part the file shows them on", () => {
  const mnx = withChords(score({ clarinet: "x", voice: "x", piano: "x" }), "c");
  expect(partsOf(mnx).map((part) => part.id)).toEqual([
    "clarinet",
    "voice",
    CHORDS,
    "piano",
  ]);
});

test("Chords isn't listed when the score's only chords are hidden", () => {
  const mnx = withChords(score({ clarinet: "x", voice: "x", piano: "x" }), "h");
  expect(partsOf(mnx).map((part) => part.id)).not.toContain(CHORDS);
});

test("chords are shown only over the part below Chords, or the last part when none is below", () => {
  const mnx = withChords(score({ clarinet: "x", voice: "x", piano: "x" }), "c");

  expect(chordsShownOn(showParts(mnx, [CHORDS, "clarinet", "piano"]))).toEqual([
    "clarinet",
  ]);
  expect(chordsShownOn(showParts(mnx, ["voice", CHORDS]))).toEqual(["voice"]);
  expect(chordsShownOn(showParts(mnx, ["voice", "piano"]))).toEqual([]);
  expect(chordsShownOn(showParts(mnx, FULL_SCORE))).toEqual(["piano"]);
});

test("a part's tablature is listed just after it, and comes with it", () => {
  const mnx = withTab(score({ clarinet: "x", voice: "x", piano: "x" }));
  expect(partsOf(mnx).slice(1, 3)).toEqual([
    { id: "voice", name: "Voice", comesWith: ["voice tab"] },
    { id: "voice tab", name: "Voice tab" },
  ]);
});

test("a part's notation and tablature are drawn where their entries are", () => {
  const mnx = withTab(score({ clarinet: "x", voice: "x", piano: "x" }));

  const content = readerLayout(
    showParts(mnx, ["voice", "clarinet", "voice tab"]),
  ).content as Json[];

  expect(content.map(tablature)).toEqual(["notation", undefined, "tab"]);
  expect(content.map((staff) => (staff.sources as Json[])[0]!.part)).toEqual([
    "voice",
    "clarinet",
    "voice",
  ]);
});

test("tablature just after its part's notation is paired with it on one staff", () => {
  const mnx = withChords(
    withTab(score({ clarinet: "x", voice: "x", piano: "x" })),
    "c",
  );
  const staves = (shown: string[]) =>
    (readerLayout(showParts(mnx, shown)).content as Json[]).map(tablature);

  expect(staves(["voice", "voice tab"])).toEqual(["both"]);
  expect(staves(["voice", CHORDS, "voice tab", "clarinet"])).toEqual([
    "both",
    undefined,
  ]);
  expect(staves(["voice tab", "voice"])).toEqual(["tab", "notation"]);
});

test("tablature alone shows its part", () => {
  const mnx = withTab(score({ clarinet: "x", voice: "x", piano: "x" }));
  const shown = showParts(mnx, ["voice tab"]);
  expect((readerLayout(shown).content as Json[]).map(tablature)).toEqual([
    "tab",
  ]);
  expect(readerScore(shown).name).toBe("Voice");
});

test("a piece shows the parts the musician prefers, in their order", () => {
  const mnx = withChords(score({ clarinet: "x", voice: "x", piano: "x" }), "c");
  const parts = partsOf(mnx);

  expect(preferredParts(parts, ["Part 3", "Tuba", "Chords", "Voice"])).toEqual([
    "piano",
    CHORDS,
    "voice",
  ]);
  expect(preferredParts(parts, ["Chords", "Tuba"])).toBe(FULL_SCORE);
  expect(preferredParts(parts, [])).toBe(FULL_SCORE);
});

test("the shown parts are in the order given, in written pitch, each part's staves braced and labelled once", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });

  const shown = showParts(mnx, ["piano", "clarinet"]);

  expect(readerScore(shown)).toMatchObject({
    layout: readerLayout(shown).id,
    useWritten: true,
  });
  expect(readerLayout(shown).content).toEqual([
    {
      type: "group",
      symbol: "brace",
      content: [staff("piano", 1), staff("piano", 2)],
    },
    staff("clarinet"),
  ]);
  expect(showParts(mnx, ["voice"]).scores).toHaveLength(1);
});

test("one part is headed with the file's name for its score", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  (mnx.layouts as Json[]).push({ id: "part-voice", content: [staff("voice")] });
  (mnx.scores as Json[]).push({ name: "Singer", layout: "part-voice" });

  expect(readerScore(showParts(mnx, ["voice"])).name).toBe("Singer");
});

test("one part without a score of its own is headed with its menu name", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  expect(readerScore(showParts(mnx, ["piano"])).name).toBe("Part 3");
});

test("one part of a file without scores is headed with its menu name", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  delete mnx.scores;
  expect(readerScore(showParts(mnx, ["voice"])).name).toBe("Voice");
});

test("several parts are a score, which has no header", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  expect(readerScore(showParts(mnx, ["clarinet", "voice"]))).toMatchObject({
    _x: { viritura: { pageSetupRole: "score" } },
  });
});

test("a group of several parts keeps its label", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  const section = {
    type: "group",
    symbol: "bracket",
    label: "Melody",
    content: [staff("clarinet"), staff("voice")],
  };
  (mnx.layouts as Json[])[0]!.content = [section];

  expect(readerLayout(showParts(mnx, ["clarinet", "voice"])).content).toEqual([
    section,
  ]);
});

test("a group of several parts stays around its shown parts while they're next to each other", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  const section = (content: Json[]) => ({
    type: "group",
    symbol: "bracket",
    label: "Melody",
    content,
  });
  (mnx.layouts as Json[])[0]!.content = [
    section([staff("clarinet"), staff("voice")]),
    staff("piano", 1),
  ];

  const content = (shown: string[]) =>
    readerLayout(showParts(mnx, shown)).content;

  expect(content(["voice", "clarinet", "piano"])).toEqual([
    section([staff("voice"), staff("clarinet")]),
    staff("piano", 1),
  ]);
  expect(content(["clarinet", "piano", "voice"])).toEqual([
    staff("clarinet"),
    staff("piano", 1),
    staff("voice"),
  ]);
});

test("a group of several parts draws as if its hidden parts weren't in the file", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  const section = (content: Json[]) => ({
    type: "group",
    symbol: "bracket",
    label: "Band",
    content,
  });
  (mnx.layouts as Json[])[0]!.content = [
    section([staff("clarinet"), staff("voice"), staff("piano", 1)]),
  ];

  expect(readerLayout(showParts(mnx, ["piano", "clarinet"])).content).toEqual([
    section([staff("piano", 1), staff("clarinet")]),
  ]);
});

test("the full score shows every part in concert pitch", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });

  const full = showParts(mnx, FULL_SCORE);

  expect(readerScore(full).useWritten).toBe(false);
  expect(readerLayout(full).content).toEqual(
    readerLayout(showParts(mnx, ["clarinet", "voice", "piano"])).content,
  );
});

test("a group none of whose parts are shown is left out", () => {
  const mnx = score({ clarinet: "x", voice: "x", piano: "x" });
  expect(readerLayout(showParts(mnx, ["voice"])).content).toEqual([
    staff("voice"),
  ]);
});

test("bars collapse into a multimeasure rest only where every shown part rests", () => {
  const mnx = score({
    clarinet: "x----x---",
    voice: "xxx---x--",
    piano: "xxxxxxxxx",
  });

  expect(readerScore(showParts(mnx, ["clarinet"])).multimeasureRests).toEqual([
    { start: "m1", duration: 4 },
    { start: "m6", duration: 3 },
  ]);
  expect(
    readerScore(showParts(mnx, ["clarinet", "voice"])).multimeasureRests,
  ).toEqual([
    { start: "m3", duration: 2 },
    { start: "m7", duration: 2 },
  ]);
  expect(
    readerScore(showParts(mnx, ["clarinet", "piano"])).multimeasureRests,
  ).toEqual([]);
});

test("while chords are shown, a multimeasure rest breaks where the chord changes", () => {
  const mnx = withChords(
    score({ clarinet: "x-----", voice: "xxxxxx", piano: "xxxxxx" }),
    "c--ch-",
  );

  expect(
    readerScore(showParts(mnx, [CHORDS, "clarinet"])).multimeasureRests,
  ).toEqual([
    { start: "m1", duration: 2 },
    { start: "m4", duration: 2 },
  ]);
  expect(readerScore(showParts(mnx, ["clarinet"])).multimeasureRests).toEqual([
    { start: "m1", duration: 5 },
  ]);
});

test("a multimeasure rest breaks where any shown part's rest breaks", () => {
  const mnx = score({ clarinet: "x----", voice: "x----", piano: "xxxxx" });
  (mnx.global as { measures: Json[] }).measures[3]!.key = { fifths: 1 };

  expect(
    readerScore(showParts(mnx, ["clarinet", "voice"])).multimeasureRests,
  ).toEqual([
    { start: "m1", duration: 2 },
    { start: "m3", duration: 2 },
  ]);
});
