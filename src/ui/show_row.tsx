import type { Show } from "../shows.ts";
import { ShowArt } from "./show_art.tsx";
import { SubscribeButton } from "./subscribe_button.tsx";

/**
 * A show in a list (Explore, search results): artwork and text that open
 * the show's page, and a subscribe button.
 */
export function ShowRow(
  { show, meta, desc, subscribed, onOpen, onToggleSubscribe }: {
    show: Show;
    /** Small line above the name ("Science · Weekly"). */
    meta: string;
    /** Line below the name (pitch or author). */
    desc?: string;
    subscribed: boolean;
    onOpen: () => void;
    onToggleSubscribe: () => void;
  },
) {
  return (
    <li>
      <a
        class="featured-main"
        href={`#show-${encodeURIComponent(show.id)}`}
        onClick={(ev) => {
          ev.preventDefault();
          onOpen();
        }}
      >
        <ShowArt show={show} class="featured" />
        <div class="featured-text">
          <div class="featured-meta">{meta}</div>
          <div class="featured-name">{show.name}</div>
          {desc && <div class="featured-desc">{desc}</div>}
        </div>
      </a>
      <SubscribeButton
        name={show.name}
        subscribed={subscribed}
        class="in-row"
        onToggle={onToggleSubscribe}
      />
    </li>
  );
}

/**
 * A pulsing placeholder in the shape of a `ShowRow`, shown while shows load.
 * It reads as "Loading" to screen readers; the shapes themselves are hidden.
 */
export function ShowRowSkeleton() {
  return (
    <li class="show-row-skeleton" role="status" aria-label="Loading">
      <div class="featured-main" aria-hidden="true">
        <span class="skeleton-art" />
        <div class="featured-text">
          <span class="skeleton-line short" />
          <span class="skeleton-line medium" />
          <span class="skeleton-line long" />
        </div>
      </div>
      <span class="skeleton-dot" aria-hidden="true" />
    </li>
  );
}
