import type { ComponentChildren } from "preact";
import { artworkFor, type Show } from "../shows.ts";

/** Sizes (see `.artwork.*` in styles.css) small enough for the thumbnail. */
const THUMBNAIL_SIZES = new Set(["small", "large", "featured", "ed-art"]);

/**
 * Show artwork: the cover image when the show has one, over its monogram on
 * its color (shown while the image loads, or if it fails). A cover that has
 * loaded is drawn in the same frame as the rest of its screen (`decoding`):
 * left to the browser, a cover seen for the first time since the app opened
 * comes a frame or more after its monogram. Size and shape
 * come from `class` (see `.artwork.*` in styles.css); the row-sized ones load
 * the cover's 100px thumbnail and the rest its full-size image. Children (badges,
 * buttons) are laid over the art.
 */
export function ShowArt(
  { show, class: cls, children }: {
    show: Show;
    class: string;
    children?: ComponentChildren;
  },
) {
  const src = artworkFor(show, THUMBNAIL_SIZES.has(cls) ? "small" : "large");
  return (
    <div
      class={`artwork ${cls}`}
      style={{ background: show.art.bg, color: show.art.fg }}
    >
      <span class="artwork-mono" aria-hidden="true">{show.art.mono}</span>
      {src && (
        <img
          class="artwork-img"
          src={src}
          alt=""
          decoding="sync"
          onError={(ev) => ev.currentTarget.remove()}
        />
      )}
      {children}
    </div>
  );
}
