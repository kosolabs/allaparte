import {
  DEFAULT_CHORD_SYMBOL_STYLE,
  type ChordSymbolStyle as EngineChordSymbolStyle,
} from "#viritura/core/model/score.ts";

export type ChordSymbolStyle = Required<EngineChordSymbolStyle>;

/**
 * How a minor chord is marked. Lowercase roots carry no suffix, and an
 * uppercase root always has one, so a minor chord never reads as a dominant.
 */
export type MinorChoice = "m" | "min" | "minus" | "lowercase";

const CHOICES: {
  [K in keyof ChordSymbolStyle]: readonly ChordSymbolStyle[K][];
} = {
  rootCase: ["uppercase", "lowercaseMinor"],
  majorSeventh: ["triangle", "maj", "M"],
  minor: ["m", "min", "minus", "none"],
  diminished: ["symbol", "dim"],
  halfDiminished: ["symbol", "minorFlatFive"],
  augmented: ["plus", "aug"],
  extensions: ["superscript", "baseline"],
};

/** A chord symbol style from storage, with defaults for anything invalid. */
export function readChordSymbolStyle(saved: unknown): ChordSymbolStyle {
  const fields = (saved ?? {}) as Record<string, unknown>;
  const style = { ...DEFAULT_CHORD_SYMBOL_STYLE };
  for (const key of Object.keys(CHOICES) as (keyof ChordSymbolStyle)[]) {
    const value = CHOICES[key].find((choice) => choice === fields[key]);
    if (value) Object.assign(style, { [key]: value });
  }
  return style;
}

export function minorChoice(style: ChordSymbolStyle): MinorChoice {
  if (style.rootCase === "lowercaseMinor") return "lowercase";
  return style.minor === "none" ? "m" : style.minor;
}

export function withMinorChoice(
  style: ChordSymbolStyle,
  choice: MinorChoice,
): ChordSymbolStyle {
  return choice === "lowercase"
    ? { ...style, rootCase: "lowercaseMinor", minor: "none" }
    : { ...style, rootCase: "uppercase", minor: choice };
}
