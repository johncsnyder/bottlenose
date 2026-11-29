import { type Episode, formatPublished, isPlayed } from "../episodes.ts";
import { EpisodeActions } from "./episode_actions.tsx";

/**
 * An episode on a show's page: date and size, title and summary, which open
 * the episode's own page. Below them, its bar of actions (`EpisodeActions`).
 */
export function EpisodeItem(
  {
    episode: e,
    isNew,
    current,
    playing,
    saved,
    downloading,
    inInbox,
    queued,
    onOpen,
    onPlay,
    onToggleDownload,
    onToggleInbox,
    onToggleQueue,
    onMore,
  }: {
    episode: Episode;
    /** Marked new: it came into the Inbox and hasn't been played since. */
    isNew: boolean;
    /** This is the episode loaded in the player. */
    current: boolean;
    /** The player is playing (only matters when `current`). */
    playing: boolean;
    /** The audio is on the device. */
    saved: boolean;
    downloading: boolean;
    /**
     * Whether the episode is in the Inbox. Leave unset when it can't be put
     * there (the show isn't subscribed to): the button is left out.
     */
    inInbox?: boolean;
    /** The episode is in the queue. */
    queued: boolean;
    /** Opens the episode's page. */
    onOpen: () => void;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: () => void;
    onToggleDownload: () => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox: () => void;
    /** Adds the episode to the queue, or takes it out. */
    onToggleQueue: () => void;
    /** Opens the episode's menu of actions. */
    onMore: () => void;
  },
) {
  const played = isPlayed(e) && !current;
  return (
    <li class={played ? "sd-episode played" : "sd-episode"}>
      <a
        class="sd-ep-link"
        href={`#episode-${encodeURIComponent(e.id)}`}
        onClick={(ev) => {
          ev.preventDefault();
          onOpen();
        }}
      >
        <div class="sd-ep-date">
          {formatPublished(e.publishedAt)}
          {e.sizeMB > 0 && ` · ${e.sizeMB} MB`}
          {isNew && <span class="sd-new">New</span>}
        </div>
        <div class="sd-ep-title">{e.title}</div>
        {e.blurb && <div class="sd-ep-summary">{e.blurb}</div>}
      </a>
      <EpisodeActions
        episode={e}
        current={current}
        playing={playing}
        saved={saved}
        downloading={downloading}
        inInbox={inInbox}
        queued={queued}
        onPlay={onPlay}
        onToggleDownload={onToggleDownload}
        onToggleInbox={onToggleInbox}
        onToggleQueue={onToggleQueue}
        onMore={onMore}
      />
    </li>
  );
}

/**
 * A pulsing placeholder in the shape of an `EpisodeItem`, shown while a
 * show's episodes load. The shapes themselves are hidden from screen readers.
 */
export function EpisodeItemSkeleton() {
  return (
    <li class="sd-episode sd-episode-skeleton" aria-hidden="true">
      <span class="skeleton-line short" />
      <span class="skeleton-line medium" />
      <span class="skeleton-line long" />
      <span class="skeleton-line long" />
      <div class="sd-ep-actions">
        <span class="skeleton-dot" />
        <span class="skeleton-line short" />
      </div>
    </li>
  );
}
