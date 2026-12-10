/**
 * What double-tapping the Apple Pencil does, which the musician chooses in
 * iPad Settings. The iOS app sends it, because Safari doesn't tell web pages
 * about double-taps.
 */
export type PencilAction = "eraser" | "previous" | "palette";

/** Returns a function that stops listening. */
export function onPencilDoubleTap(act: (action: PencilAction) => void) {
  const listener = (event: Event) =>
    act((event as CustomEvent<PencilAction>).detail);
  window.addEventListener("pencildoubletap", listener);
  return () => window.removeEventListener("pencildoubletap", listener);
}
