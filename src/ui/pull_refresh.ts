/**
 * Pulling a scrolling list down from its top to refresh it, without any
 * state in the component: the pull is kept against the list itself. The
 * list holds a `.pull-indicator` (see PullIndicator in the screen), which
 * comes down with the finger; let go past the mark and `refresh` runs.
 */
interface Pull {
  /** Where the finger went down (px from the top of the window). */
  startY: number;
  /** How far the indicator has come down (px). */
  distance: number;
  indicator: HTMLElement | null;
}

const pulls = new WeakMap<Element, Pull>();

/** How far the indicator must come down to refresh (px). */
const MARK = 64;
/** The furthest it comes down. */
const MAX = 96;
/** The indicator moves this much of the finger's travel. */
const DRAG = 0.5;

function draw(pull: Pull): void {
  const style = pull.indicator?.style;
  style?.setProperty("--pull", `${pull.distance}px`);
  style?.setProperty("--pull-turn", `${pull.distance * 3}deg`);
  style?.setProperty("--pull-show", String(Math.min(1, pull.distance / MARK)));
  pull.indicator?.classList.toggle("armed", pull.distance >= MARK);
}

function finish(list: Element): Pull | undefined {
  const pull = pulls.get(list);
  if (!pull) return undefined;
  pulls.delete(list);
  // Back up, with the slide the stylesheet gives it when not being pulled.
  pull.indicator?.classList.remove("pulling", "armed");
  pull.indicator?.removeAttribute("style");
  return pull;
}

/**
 * Event handlers for the list. A pull only starts with the list scrolled to
 * its top, and not at all when `enabled` is false.
 */
export function pullToRefresh(refresh: () => void, enabled = true) {
  return {
    onTouchStart(ev: TouchEvent) {
      const list = ev.currentTarget as HTMLElement;
      finish(list);
      if (!enabled || ev.touches.length !== 1 || list.scrollTop > 0) return;
      pulls.set(list, {
        startY: ev.touches[0].clientY,
        distance: 0,
        indicator: list.querySelector<HTMLElement>(".pull-indicator"),
      });
    },
    onTouchMove(ev: TouchEvent) {
      const list = ev.currentTarget as HTMLElement;
      const pull = pulls.get(list);
      if (!pull) return;
      // The list scrolled instead: this touch isn't a pull.
      if (list.scrollTop > 0 || ev.touches.length !== 1) {
        return void finish(list);
      }
      const travel = ev.touches[0].clientY - pull.startY;
      pull.distance = Math.max(0, Math.min(MAX, travel * DRAG));
      pull.indicator?.classList.toggle("pulling", pull.distance > 0);
      draw(pull);
    },
    onTouchEnd(ev: TouchEvent) {
      const pull = finish(ev.currentTarget as HTMLElement);
      if (pull && pull.distance >= MARK) refresh();
    },
    onTouchCancel(ev: TouchEvent) {
      finish(ev.currentTarget as HTMLElement);
    },
  };
}
