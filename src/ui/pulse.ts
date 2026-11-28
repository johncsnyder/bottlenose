const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Briefly shrinks an element and lets it spring back: the feedback for a
 * tap, in place of a background highlight.
 */
export function pulse(el: Element | null | undefined): void {
  if (!el || reduceMotion.matches) return;
  el.animate(
    { transform: ["scale(1)", "scale(0.78)", "scale(1)"] },
    { duration: 260, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  );
}

/**
 * For a container's `onClick`: pulses the icon of whichever of its buttons
 * was tapped (a button's icon is its first child).
 */
export function pulseTappedIcon(ev: Event): void {
  const button = (ev.target as Element | null)?.closest?.("button");
  pulse(button?.firstElementChild);
}
