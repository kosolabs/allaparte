import { expect, test } from "vitest";
import { openingOf } from "./opening.js";

const quarter = { base: "quarter" };

function score(...measures: object[]) {
  return { global: { measures } };
}

test("a piece opens with its first tempo, time and key signature", () => {
  const mnx = score(
    {
      tempos: [{ bpm: 120, value: quarter }],
      time: { count: 4, unit: 4, display: "common" },
      key: { fifths: -4 },
    },
    { tempos: [{ bpm: 80, value: quarter }], key: { fifths: 0 } },
  );
  expect(openingOf(mnx)).toEqual({
    tempo: { bpm: 120, value: quarter },
    time: { count: 4, unit: 4 },
    fifths: -4,
  });
});

test("the tempo can come after a pickup bar", () => {
  const mnx = score({}, { tempos: [{ bpm: 96, value: quarter }] });
  expect(openingOf(mnx).tempo?.bpm).toBe(96);
});

test("a tempo change later on isn't how the piece opens", () => {
  const mnx = score({}, {}, { tempos: [{ bpm: 60, value: quarter }] });
  expect(openingOf(mnx)).toEqual({});
});

test("a swing marking beside the tempo doesn't hide it", () => {
  const tempos = [{ swing: { mode: "swing" } }, { bpm: 140, value: quarter }];
  const mnx = score({ _x: { viritura: { tempos } } });
  expect(openingOf(mnx).tempo?.bpm).toBe(140);
});
