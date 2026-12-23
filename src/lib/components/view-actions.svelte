<script lang="ts">
  import { getCommands } from "#lib/commands.svelte.js";
  import type { Ink } from "#lib/ink.svelte.js";
  import {
    arrangeParts,
    FULL_SCORE,
    partAlone,
    type Part,
    type PartsShown,
  } from "#lib/parts-shown.js";
  import {
    STAFF_SIZE,
    type ViewMode,
    type ViewSettings,
  } from "#lib/view-settings.js";
  import {
    BookOpen,
    Eraser,
    Eye,
    FileText,
    Lock,
    Minus,
    PenLine,
    Plus,
    Redo2,
    Rows2,
    ScrollText,
    StretchVertical,
    Trash2,
    Type,
    Undo2,
    Users,
  } from "@lucide/svelte";
  import { Action } from "kosui";

  interface Props {
    settings: ViewSettings;
    parts: Part[];
    shownParts: PartsShown;
    partsOrder: readonly string[];
    ink: Ink;
    /** Whether this device has written with an Apple Pencil. */
    pencilUsed: boolean;
    /** Starts typing text on the music. */
    onwritetext: () => void;
  }

  let {
    settings = $bindable(),
    parts,
    shownParts = $bindable(),
    partsOrder = $bindable(),
    ink,
    pencilUsed,
    onwritetext,
  }: Props = $props();

  const LAYOUTS: { mode: ViewMode; name: string; icon: typeof BookOpen }[] = [
    { mode: "pages", name: "Pages", icon: BookOpen },
    { mode: "halves", name: "Halves", icon: Rows2 },
    { mode: "scroll", name: "Scroll", icon: ScrollText },
  ];
  /** How far one step changes the staff size: 10% of the default. */
  const STAFF_STEP = 2 * STAFF_SIZE.step;

  getCommands().offer(() => [
    ...LAYOUTS.map(
      ({ mode, name, icon }) =>
        new Action({
          id: `layout.${mode}`,
          category: "Layout",
          name,
          icon,
          selected: () => settings.mode === mode,
          callback: () => (settings.mode = mode),
        }),
    ),
    new Action({
      id: "display.larger",
      category: "Display",
      name: "Larger staff size",
      icon: Plus,
      enabled: () => settings.staffSize < STAFF_SIZE.max,
      callback: () => resizeStaff(STAFF_STEP),
    }),
    new Action({
      id: "display.smaller",
      category: "Display",
      name: "Smaller staff size",
      icon: Minus,
      enabled: () => settings.staffSize > STAFF_SIZE.min,
      callback: () => resizeStaff(-STAFF_STEP),
    }),
    new Action({
      id: "display.fill",
      category: "Display",
      name: "Fill each page",
      icon: StretchVertical,
      enabled: () => settings.mode !== "scroll",
      selected: () => settings.fillPages,
      callback: () => (settings.fillPages = !settings.fillPages),
    }),
    new Action({
      id: "display.zoom",
      category: "Display",
      name: "Lock zoom",
      icon: Lock,
      selected: () => settings.zoomLocked,
      callback: () => (settings.zoomLocked = !settings.zoomLocked),
    }),
    new Action({
      id: "display.everyones-ink",
      category: "Display",
      name: "Everyone's ink",
      icon: Users,
      selected: () => settings.everyonesInk,
      callback: () => (settings.everyonesInk = !settings.everyonesInk),
    }),
    ...(parts.length > 1
      ? [
          new Action({
            id: "parts.full-score",
            category: "Parts",
            name: "Full score",
            icon: FileText,
            selected: () => shownParts === FULL_SCORE,
            callback: showFullScore,
          }),
          ...parts.filter(isPart).map(
            (part) =>
              new Action({
                id: `parts.${part.id}`,
                category: "Parts",
                name: `Only ${part.name}`,
                icon: Eye,
                selected: () => showsOnly(part),
                callback: () => (shownParts = partAlone(part)),
              }),
          ),
        ]
      : []),
    new Action({
      id: "pencil.pen",
      category: "Pencil",
      name: "Pen",
      icon: PenLine,
      enabled: () => pencilUsed,
      selected: () => ink.tool === "pen",
      callback: () => (ink.tool = "pen"),
    }),
    new Action({
      id: "pencil.text",
      category: "Pencil",
      name: "Text",
      icon: Type,
      selected: () => ink.tool === "text",
      callback: onwritetext,
    }),
    new Action({
      id: "pencil.eraser",
      category: "Pencil",
      name: "Eraser",
      icon: Eraser,
      enabled: () => pencilUsed,
      selected: () => ink.tool === "eraser",
      callback: () => (ink.tool = "eraser"),
    }),
    new Action({
      id: "pencil.undo",
      category: "Pencil",
      name: "Undo",
      icon: Undo2,
      enabled: () => ink.canUndo,
      callback: () => ink.undo(),
    }),
    new Action({
      id: "pencil.redo",
      category: "Pencil",
      name: "Redo",
      icon: Redo2,
      enabled: () => ink.canRedo,
      callback: () => ink.redo(),
    }),
    new Action({
      id: "pencil.clear",
      category: "Pencil",
      name: "Clear my ink",
      icon: Trash2,
      enabled: () => ink.groups.length > 0,
      callback: () => ink.clear(),
    }),
  ]);

  function resizeStaff(by: number) {
    const { min, max } = STAFF_SIZE;
    settings.staffSize = Math.min(max, Math.max(min, settings.staffSize + by));
  }

  function showFullScore() {
    partsOrder = arrangeParts(parts, shownParts, partsOrder).map(
      ({ id }) => id,
    );
    shownParts = FULL_SCORE;
  }

  /** Tablature and chord symbols come with a part rather than alone. */
  function isPart(part: Part) {
    return part.comesWith !== undefined;
  }

  function showsOnly(part: Part) {
    const alone = partAlone(part);
    return (
      shownParts !== FULL_SCORE &&
      shownParts.length === alone.length &&
      alone.every((id) => shownParts.includes(id))
    );
  }
</script>
