import { artworkFor, type Show } from "../shows.ts";

/**
 * Large cover for Now Playing: the show's cover image when it has one, over
 * its monogram and name on concentric rings (shown while the image loads, if
 * it fails, or when there is none).
 * A square that fills its container (which must have a set size, like
 * `.np-art-slot`), up to 300px.
 */
export function HeroArt({ show }: { show: Show }) {
  const src = artworkFor(show, "large");
  return (
    <div
      class="np-art"
      role="img"
      aria-label={`${show.name} cover art`}
      style={{ background: show.art.bg, color: show.art.fg }}
    >
      <svg aria-hidden="true" viewBox="0 0 300 300" fill="none">
        {[60, 95, 130, 165].map((r) => (
          <circle
            key={r}
            cx="150"
            cy="150"
            r={r}
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          />
        ))}
      </svg>
      <span class="np-art-mono">{show.art.mono}</span>
      <span class="np-art-show">{show.name}</span>
      {src && (
        <img
          class="artwork-img"
          src={src}
          alt=""
          decoding="async"
          onError={(ev) => ev.currentTarget.remove()}
        />
      )}
    </div>
  );
}
