/**
 * Cancels a touch event if the Apple Pencil is one of its touches, so Safari
 * neither scrolls, selects nor starts Scribble under it. Pointer events still
 * arrive, and fingers are left alone.
 */
function cancelStylus(event: TouchEvent) {
  const touches = [...event.touches] as (Touch & { touchType?: string })[];
  if (touches.some((touch) => touch.touchType === "stylus")) {
    event.preventDefault();
  }
}

/** Cancels the Pencil's touches of a kind on a target, until disposed. */
export function cancelStylusOn(
  target: EventTarget,
  type: "touchstart" | "touchmove",
) {
  const cancel = (event: Event) => cancelStylus(event as TouchEvent);
  target.addEventListener(type, cancel, { passive: false });
  return () => target.removeEventListener(type, cancel);
}
