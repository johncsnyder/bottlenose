/**
 * Reordering the items of a list by dragging a handle, without any state in
 * the component: the drag is kept against the handle itself. The item is
 * lifted as soon as its handle is pressed, to show it has been taken hold
 * of; it then follows the pointer and the others slide out of its way.
 */
import { hapticGrab } from "../haptic.ts";

interface Drag {
  pointer: number;
  y: number;
  item: HTMLElement;
  /** The list's items when the drag began, in order. */
  items: HTMLElement[];
  /** Each item's vertical centre when the drag began. */
  centres: number[];
  from: number;
  to: number;
  /** The press has moved far enough to be a drag (not a tap). */
  moved: boolean;
}

const drags = new WeakMap<Element, Drag>();

/** How far a press may wander before it's a drag (px). */
const SLOP = 4;

function finish(handle: Element, drop: boolean): Drag | undefined {
  const drag = drags.get(handle);
  if (!drag) return undefined;
  drags.delete(handle);
  const list = drag.item.parentElement;
  // Without the slide: the items take their new places at once.
  list?.classList.remove("reordering");
  drag.item.classList.remove("dragging");
  for (const el of drag.items) el.style.transform = "";
  return drop && drag.moved ? drag : undefined;
}

/**
 * Event handlers for an item's drag handle. Dragging it moves the item, and
 * `onMove` is called with where it was and where it was dropped (indexes
 * among its siblings) when that differs. A tap does nothing; Enter or Space, with
 * the handle focused, calls `onKey` instead, as the keyboard's way to move
 * an item. Spread them onto the handle, which needs
 * `touch-action: none` so a drag isn't taken as a scroll. From the press to
 * its end, the list has the class "reordering" and the item "dragging".
 */
export function reorderHandle(
  onMove: (from: number, to: number) => void,
  onKey: () => void,
) {
  return {
    onPointerDown(ev: PointerEvent) {
      const handle = ev.currentTarget as HTMLElement;
      const item = handle.closest("li");
      const list = item?.parentElement;
      if (ev.button !== 0 || !item || !list || drags.has(handle)) return;
      const items = [...list.children] as HTMLElement[];
      const from = items.indexOf(item);
      drags.set(handle, {
        pointer: ev.pointerId,
        y: ev.clientY,
        item,
        items,
        centres: items.map((el) => {
          const r = el.getBoundingClientRect();
          return r.top + r.height / 2;
        }),
        from,
        to: from,
        moved: false,
      });
      // Lifted at once, with a buzz where there is one, not when it first
      // moves: a press that waits to see it taken hold of would wait for
      // nothing.
      item.classList.add("dragging");
      list.classList.add("reordering");
      hapticGrab();
      try {
        handle.setPointerCapture(ev.pointerId);
      } catch { /* the pointer is already gone */ }
    },
    onPointerMove(ev: PointerEvent) {
      const handle = ev.currentTarget as HTMLElement;
      const drag = drags.get(handle);
      if (!drag || drag.pointer !== ev.pointerId) return;
      const dy = ev.clientY - drag.y;
      if (!drag.moved) {
        if (Math.abs(dy) <= SLOP) return;
        drag.moved = true;
      }
      const { item, items, centres, from } = drag;
      const centre = centres[from] + dy;
      // Its new place: after every other item whose centre it has passed.
      const to = centres.filter((c, i) => i !== from && c < centre).length;
      drag.to = to;
      const height = item.offsetHeight;
      item.style.transform = `translateY(${dy}px)`;
      items.forEach((el, i) => {
        if (i === from) return;
        const shift = i > from && i <= to
          ? -height
          : i < from && i >= to
          ? height
          : 0;
        el.style.transform = shift ? `translateY(${shift}px)` : "";
      });
    },
    onPointerUp(ev: PointerEvent) {
      const drag = finish(ev.currentTarget as Element, true);
      if (drag && drag.to !== drag.from) onMove(drag.from, drag.to);
    },
    onPointerCancel: (ev: PointerEvent) =>
      void finish(ev.currentTarget as Element, false),
    // A touch on the handle is all ours: the browser makes nothing of it.
    // Held still, it would otherwise be a long press, with the system's own
    // buzz for one, well after ours.
    onTouchStart: (ev: TouchEvent) => ev.preventDefault(),
    onClick(ev: MouseEvent) {
      // Only the keyboard's click (it counts no presses): a tap or a
      // mouse's click leaves the item where it is.
      if (ev.detail === 0) onKey();
    },
  };
}
