import type { ComponentChildren } from "preact";
import type { Show } from "../shows.ts";

/**
 * Show artwork: the cover image when the show has one, over its monogram on
 * its color (shown while the image loads, or if it fails). Size and shape
 * come from `class` (see `.artwork.*` in styles.css). Children (badges,
 * buttons) are laid over the art.
 */
export function ShowArt(
  { show, class: cls, children }: {
    show: Show;
    class: string;
    children?: ComponentChildren;
  },
) {
  return (
    <div
      class={`artwork ${cls}`}
      style={{ background: show.art.bg, color: show.art.fg }}
    >
      <span class="artwork-mono" aria-hidden="true">{show.art.mono}</span>
      {show.artworkUrl && (
        <img
          class="artwork-img"
          src={show.artworkUrl}
          alt=""
          loading="lazy"
          decoding="async"
          onError={(ev) => ev.currentTarget.remove()}
        />
      )}
      {children}
    </div>
  );
}
