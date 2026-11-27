/**
 * Long-press detection for a row, without any state in the component: the
 * timer and the press's starting point are kept against the element itself.
 */
interface Press {
  timer: ReturnType<typeof setTimeout>;
  x: number;
  y: number;
}

const presses = new WeakMap<Element, Press>();
/** Elements whose current press turned into a long press. */
const fired = new WeakSet<Element>();

/** How long a press must be held, and how far it may wander (px). */
const HOLD_MS = 450;
const SLOP = 10;

function cancel(el: Element): void {
  const press = presses.get(el);
  if (press) clearTimeout(press.timer);
  presses.delete(el);
}

/**
 * Event handlers that call `onLongPress` when the element is pressed and
 * held. A press that moves (a scroll) or ends early is not one. Spread them
 * onto the element, and have its click handler skip the click that follows a
 * long press by checking `consumeLongPress`.
 */
export function longPress(onLongPress: () => void) {
  return {
    onPointerDown(ev: PointerEvent) {
      const el = ev.currentTarget as Element;
      cancel(el);
      fired.delete(el);
      // Only the primary button or a touch; not a right-click.
      if (ev.button !== 0) return;
      const timer = setTimeout(() => {
        presses.delete(el);
        fired.add(el);
        onLongPress();
      }, HOLD_MS);
      presses.set(el, { timer, x: ev.clientX, y: ev.clientY });
    },
    onPointerMove(ev: PointerEvent) {
      const el = ev.currentTarget as Element;
      const press = presses.get(el);
      if (!press) return;
      if (Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > SLOP) {
        cancel(el);
      }
    },
    onPointerUp: (ev: PointerEvent) => cancel(ev.currentTarget as Element),
    onPointerCancel: (ev: PointerEvent) => cancel(ev.currentTarget as Element),
    onPointerLeave: (ev: PointerEvent) => cancel(ev.currentTarget as Element),
    // A long press on a link would otherwise open the browser's own menu.
    onContextMenu: (ev: Event) => ev.preventDefault(),
  };
}

/**
 * True, once, if the press that just ended on `el` was a long press: the
 * click that follows it should be ignored.
 */
export function consumeLongPress(el: Element): boolean {
  return fired.delete(el);
}
