<script lang="ts">
  import {
    minorChoice,
    withMinorChoice,
    type ChordSymbolStyle,
    type MinorChoice,
  } from "#lib/chord-symbol-style.js";
  import { Disclosure, ToggleButton, ToggleGroup } from "kosui";
  import type { Snippet } from "svelte";

  interface Props {
    style: ChordSymbolStyle;
    pin?: Snippet;
  }

  let { style = $bindable(), pin }: Props = $props();

  interface Run {
    text: string;
    music?: boolean;
    raised?: boolean;
  }

  interface Row {
    label: string;
    value: string;
    choices: { value: string; label: string; specimen: Run[] }[];
    choose: (value: string) => void;
  }

  // SMuFL code points, drawn in Bravura as the engine draws them.
  const GLYPH = {
    majorSeventh: "\uE873",
    minor: "\uE874",
    diminished: "\uE870",
    halfDiminished: "\uE871",
    augmented: "\uE872",
    flat: "\uED60",
  };

  const MINOR_LABELS: Record<MinorChoice, string> = {
    m: "m",
    min: "min",
    minus: "Minus sign",
    lowercase: "Lowercase root",
  };

  const rows: Row[] = $derived([
    row(
      "Major seventh",
      "majorSeventh",
      { triangle: "Triangle", maj: "maj", M: "M" },
      (s) => [{ text: "C" }, ...majorSeventh(s), number(s, "7")],
    ),
    {
      label: "Minor",
      value: minorChoice(style),
      choices: (Object.entries(MINOR_LABELS) as [MinorChoice, string][]).map(
        ([value, label]) => {
          const s = withMinorChoice(style, value);
          return {
            value,
            label,
            specimen: [...minorRoot(s, "D"), number(s, "7")],
          };
        },
      ),
      choose: (value) => (style = withMinorChoice(style, value as MinorChoice)),
    },
    row("Diminished", "diminished", { symbol: "Circle", dim: "dim" }, (s) => [
      { text: "B" },
      s.diminished === "symbol"
        ? { text: GLYPH.diminished, music: true }
        : { text: "dim" },
      number(s, "7"),
    ]),
    row(
      "Half-diminished",
      "halfDiminished",
      { symbol: "Slashed circle", minorFlatFive: "Minor seventh flat five" },
      (s) =>
        s.halfDiminished === "symbol"
          ? [
              { text: "B" },
              { text: GLYPH.halfDiminished, music: true },
              number(s, "7"),
            ]
          : [
              ...minorRoot(s, "B"),
              number(s, "7"),
              { ...number(s, GLYPH.flat), music: true },
              number(s, "5"),
            ],
    ),
    row("Augmented", "augmented", { plus: "Plus", aug: "aug" }, (s) => [
      { text: "C" },
      s.augmented === "plus"
        ? { text: GLYPH.augmented, music: true }
        : { text: "aug" },
    ]),
    row(
      "Numbers",
      "extensions",
      { superscript: "Raised", baseline: "On the line" },
      (s) => [{ text: "G" }, number(s, "7")],
    ),
  ]);

  function row<K extends keyof ChordSymbolStyle>(
    label: string,
    key: K,
    labels: Record<ChordSymbolStyle[K], string>,
    specimen: (style: ChordSymbolStyle) => Run[],
  ): Row {
    return {
      label,
      value: style[key],
      choices: (Object.entries(labels) as [ChordSymbolStyle[K], string][]).map(
        ([value, label]) => ({
          value,
          label,
          specimen: specimen({ ...style, [key]: value }),
        }),
      ),
      choose: (value) => (style = { ...style, [key]: value }),
    };
  }

  function majorSeventh(s: ChordSymbolStyle): Run[] {
    return [
      s.majorSeventh === "triangle"
        ? { text: GLYPH.majorSeventh, music: true }
        : { text: s.majorSeventh },
    ];
  }

  function minorRoot(s: ChordSymbolStyle, root: string): Run[] {
    const lowercase = s.rootCase === "lowercaseMinor";
    const marker: Run[] = {
      m: [{ text: "m" }],
      min: [{ text: "min" }],
      minus: [{ text: GLYPH.minor, music: true }],
      none: [],
    }[s.minor];
    return [{ text: lowercase ? root.toLowerCase() : root }, ...marker];
  }

  function number(s: ChordSymbolStyle, text: string): Run {
    return { text, raised: s.extensions === "superscript" };
  }
</script>

<Disclosure size="sm" class="-mx-4">
  {#snippet summary()}Chord symbols{/snippet}
  <div class="flex flex-col gap-3">
    {#if pin}
      <div class="-mt-1 -mb-2 flex justify-end">{@render pin()}</div>
    {/if}
    {#each rows as { label, value, choices, choose } (label)}
      <div class="flex flex-col gap-1.5 text-sm">
        {label}
        <ToggleGroup
          {value}
          onChange={choose}
          aria-label={label}
          class="w-full"
        >
          {#each choices as choice (choice.value)}
            <ToggleButton
              value={choice.value}
              aria-label={choice.label}
              class="flex-1 px-1 font-[Viritura_Serif,serif] text-base"
            >
              <span aria-hidden="true">
                {#each choice.specimen as { text, music, raised }, i (i)}<span
                    class={[
                      music && "font-[Bravura]",
                      raised && "relative -top-[0.35em] text-[0.72em]",
                    ]}>{text}</span
                  >{/each}
              </span>
            </ToggleButton>
          {/each}
        </ToggleGroup>
      </div>
    {/each}
  </div>
</Disclosure>
