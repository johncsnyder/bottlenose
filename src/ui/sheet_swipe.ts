/**
 * Swiping a sheet down to close it, without any state in the component: the
 * swipe is kept against the sheet itself. The sheet follows the finger
 * down (never up), and the scrim behind it clears as it goes. Let go far
 * enough down, or with a flick, and it slides away and closes; otherwise
 * it comes back.
 */
interface Swipe {
  pointer: number;
  y: number;
  /** The last move but one: for how fast it was going when let go. */
  lastY: number;
  lastAt: number;
  speed: number;
  /** The press has moved far enough down to be a swipe (not a tap). */
  moved: boolean;
}

const swipes = new WeakMap<Element, Swipe>();

/** How far down a press may wander before it's a swipe (px). */
const SLOP = 8;
/** Let go this far down (px), or this part of the sheet's height, it closes. */
const FAR = 120;
const FAR_PART = 0.35;
/** Or let go moving down this fast (px/ms), having come at least this far. */
const FLICK = 0.5;
const FLICK_FAR = 24;
/** How long the sheet takes to slide away, or back (ms). */
const SLIDE_MS = 180;
/** The scrim's darkness (styles.css). */
const SCRIM = 0.5;

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** Puts the sheet `dy` px down, with the scrim cleared to match. */
function place(sheet: HTMLElement, dy: number): void {
  sheet.style.transform = dy ? `translateY(${dy}px)` : "";
  const scrim = sheet.parentElement;
  if (!scrim) return;
  const gone = Math.min(1, dy / sheet.offsetHeight);
  scrim.style.backgroundColor = dy ? `rgb(0 0 0 / ${SCRIM * (1 - gone)})` : "";
}

/** Slides the sheet to `dy` px down, then runs `then`. */
function slide(sheet: HTMLElement, dy: number, then?: () => void): void {
  const scrim = sheet.parentElement;
  const ms = reduceMotion.matches ? 0 : SLIDE_MS;
  const ease = `${ms}ms cubic-bezier(0.2, 0, 0, 1)`;
  sheet.style.transition = `transform ${ease}`;
  if (scrim) scrim.style.transition = `background-color ${ease}`;
  place(sheet, dy);
  setTimeout(() => {
    sheet.style.transition = "";
    if (scrim) scrim.style.transition = "";
    then?.();
  }, ms);
}

/**
 * Event handlers for a sheet (the `.sheet` in a `.sheet-scrim`): swiping it
 * down calls `onClose`, once it has slid away. Spread them onto the sheet,
 * which needs `touch-action: none` so a swipe isn't taken as a scroll.
 */
export function sheetSwipe(onClose: () => void) {
  const end = (ev: PointerEvent, close: boolean) => {
    const sheet = ev.currentTarget as HTMLElement;
    const swipe = swipes.get(sheet);
    if (!swipe || swipe.pointer !== ev.pointerId) return;
    swipes.delete(sheet);
    if (!swipe.moved) return;
    // The click that ends a swipe isn't one on whatever was under it.
    const swallow = (click: Event) => {
      click.stopPropagation();
      click.preventDefault();
    };
    sheet.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => sheet.removeEventListener("click", swallow, true));
    const dy = Math.max(0, ev.clientY - swipe.y);
    const far = Math.min(FAR, sheet.offsetHeight * FAR_PART);
    if (close && (dy > far || (swipe.speed > FLICK && dy > FLICK_FAR))) {
      slide(sheet, sheet.offsetHeight, onClose);
    } else {
      slide(sheet, 0);
    }
  };
  return {
    onPointerDown(ev: PointerEvent) {
      const sheet = ev.currentTarget as HTMLElement;
      if (ev.button !== 0 || swipes.has(sheet)) return;
      swipes.set(sheet, {
        pointer: ev.pointerId,
        y: ev.clientY,
        lastY: ev.clientY,
        lastAt: ev.timeStamp,
        speed: 0,
        moved: false,
      });
    },
    onPointerMove(ev: PointerEvent) {
      const sheet = ev.currentTarget as HTMLElement;
      const swipe = swipes.get(sheet);
      if (!swipe || swipe.pointer !== ev.pointerId) return;
      const dy = ev.clientY - swipe.y;
      if (!swipe.moved) {
        if (dy <= SLOP) return;
        swipe.moved = true;
        // From here the swipe is the sheet's, wherever the finger goes, and
        // not a press on the button it began on.
        try {
          sheet.setPointerCapture(ev.pointerId);
        } catch { /* the pointer is already gone */ }
      }
      const dt = ev.timeStamp - swipe.lastAt;
      if (dt > 0) swipe.speed = (ev.clientY - swipe.lastY) / dt;
      swipe.lastY = ev.clientY;
      swipe.lastAt = ev.timeStamp;
      place(sheet, Math.max(0, dy));
    },
    onPointerUp: (ev: PointerEvent) => end(ev, true),
    onPointerCancel: (ev: PointerEvent) => end(ev, false),
  };
}
