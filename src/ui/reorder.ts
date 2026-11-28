/**
 * Reordering the items of a list by dragging a handle, without any state in
 * the component: the drag is kept against the handle itself. The dragged
 * item follows the pointer and the others slide out of its way.
 */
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
/** Handles whose current press turned into a drag. */
const dragged = new WeakSet<Element>();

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
 * among its siblings) when that differs. A tap (or Enter, or Space) calls
 * `onTap` instead. Spread them onto the handle, which needs
 * `touch-action: none` so a drag isn't taken as a scroll. While a drag runs,
 * the list has the class "reordering" and the item "dragging".
 */
export function reorderHandle(
  onMove: (from: number, to: number) => void,
  onTap: () => void,
) {
  return {
    onPointerDown(ev: PointerEvent) {
      const handle = ev.currentTarget as HTMLElement;
      dragged.delete(handle);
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
        dragged.add(handle);
        drag.item.classList.add("dragging");
        drag.item.parentElement?.classList.add("reordering");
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
    onClick(ev: Event) {
      // The click that ends a drag has already been acted on.
      if (dragged.delete(ev.currentTarget as Element)) return;
      onTap();
    },
  };
}
