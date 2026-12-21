// Keep a tiny finger movement from turning a purchase tap into a drag.
export function isDrawerDrag(dx: number, dy: number) {
  return Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx);
}

// Native scroll offsets can stop a fraction of a point above zero.
export function atOfferTop(offset: number) {
  return offset <= 1;
}

// Keep a gesture that began inside the list with the list, even if it reaches the top.
export function shouldCaptureDrawer(dx: number, dy: number, initialOffset: number) {
  return atOfferTop(initialOffset) && dy > 0 && isDrawerDrag(dx, dy);
}

// Apply the close threshold only after the drawer owns the gesture.
export function shouldExpand(open: boolean, dy: number, velocity: number, travel: number) {
  if (open) return dy < 24 && !(dy > 8 && velocity > 0.45);
  return dy <= -Math.min(80, travel * 0.35) || (dy < -8 && velocity < -0.45);
}
