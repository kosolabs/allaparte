/** How far fingers pinch before it looks meant, rather than a resting palm. */
const MEANT = 1.2;

/**
 * Keeps the browser from zooming until the returned function is called, and
 * calls `onattempt` when someone pinches as if to zoom.
 *
 * Safari ignores the viewport's user-scalable, so pinches are refused here.
 * Only Safari reports pinches, so others refuse them without a call.
 */
export function lockZoom(onattempt: () => void) {
  const page = document.documentElement;
  const refuse = (event: Event) => event.preventDefault();
  const watch = (event: Event) => {
    const { scale } = event as Event & { scale: number };
    if (scale > MEANT || scale < 1 / MEANT) onattempt();
  };
  page.style.touchAction = "pan-x pan-y";
  document.addEventListener("gesturestart", refuse);
  document.addEventListener("gesturechange", watch);
  return () => {
    page.style.touchAction = "";
    document.removeEventListener("gesturestart", refuse);
    document.removeEventListener("gesturechange", watch);
  };
}
