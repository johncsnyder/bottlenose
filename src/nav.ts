/**
 * Back-button support for in-app views (Now Playing, sub-pages). Opening one
 * pushes a history entry, so Android's back button (or gesture) closes it
 * instead of leaving the app.
 */

const closers: Array<() => void> = [];

/** Shows a view; `close` runs when the user goes back past it. */
export function pushView(close: () => void): void {
  closers.push(close);
  history.pushState({ depth: closers.length }, "");
}

/** Goes back one view, as if the user pressed back. */
export function back(): void {
  if (closers.length) history.back();
}

/** Closes every open view (e.g. when switching tabs). */
export function backToRoot(): void {
  if (closers.length) history.go(-closers.length);
}

let afterBack: (() => void) | undefined;

/** Goes back one view, then runs `then` (e.g. to open another view). */
export function backThen(then: () => void): void {
  if (!closers.length) return then();
  afterBack = then;
  history.back();
}

/** Closes every open view, then runs `then`. */
export function backToRootThen(then: () => void): void {
  if (!closers.length) return then();
  afterBack = then;
  history.go(-closers.length);
}

// One popstate can cover several entries (history.go(-n)), so close every
// view above the depth we landed on.
addEventListener("popstate", () => {
  const depth = (history.state?.depth as number | undefined) ?? 0;
  while (closers.length > depth) closers.pop()!();
  const then = afterBack;
  afterBack = undefined;
  then?.();
});
