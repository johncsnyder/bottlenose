import type { ComponentChildren } from "preact";
import {
  type Episode,
  formatMinutes,
  pluralize,
  timeLabel,
} from "../episodes.ts";
import type { Show } from "../shows.ts";
import { ProgressMini } from "./progress_mini.tsx";
import { ShowArt } from "./show_art.tsx";

/** The tabs Home shows a short version of. */
export type HomeSection = "queue" | "inbox" | "shows";

/**
 * Home screen: short versions of the Queue, the Inbox and "Your shows", each
 * under a heading whose "See all" opens its tab. Under the queue's and the
 * Inbox's episodes is how many more each has, when it has more. A section
 * with nothing in it stays, and says so.
 */
export function HomeScreen(
  {
    queue,
    queueCount,
    queueMinutes,
    inbox,
    inboxCount,
    newCount,
    newIds,
    shows,
    newByShow,
    showOf,
    currentId,
    playing,
    onOpenEpisode,
    onPlay,
    onOpenShow,
    onSeeAll,
  }: {
    /** The first episodes up next, first to play first. */
    queue: Episode[];
    /** How many episodes are up next in all, and their minutes left. */
    queueCount: number;
    queueMinutes: number;
    /** The newest episodes in the Inbox. */
    inbox: Episode[];
    /** How many episodes the Inbox lists in all. */
    inboxCount: number;
    /** How many Inbox episodes are marked new. */
    newCount: number;
    /** The ids of the episodes marked new. */
    newIds: ReadonlySet<string>;
    /** The subscribed shows. */
    shows: Show[];
    /** New episodes per show id. */
    newByShow: ReadonlyMap<string, number>;
    showOf: (e: Episode) => Show;
    /** The episode loaded in the player, if any. */
    currentId?: string;
    /** The player is playing. */
    playing: boolean;
    /** Opens the episode in the player. */
    onOpenEpisode: (e: Episode) => void;
    /** Plays the episode, or pauses and resumes the one that's playing. */
    onPlay: (e: Episode) => void;
    onOpenShow: (show: Show) => void;
    /** Opens a section's own tab. */
    onSeeAll: (section: HomeSection) => void;
  },
) {
  const row = (e: Episode) => (
    <HomeEpisode
      key={e.id}
      episode={e}
      show={showOf(e)}
      isNew={newIds.has(e.id)}
      current={currentId === e.id}
      playing={playing}
      onOpen={() => onOpenEpisode(e)}
      onPlay={() => onPlay(e)}
    />
  );
  return (
    <>
      <header class="screen-header">
        <h1>Home</h1>
      </header>
      <main class="home">
        <Section
          id="home-queue-h"
          title="Up next"
          detail={queueCount > 0 &&
            `${pluralize(queueCount, "episode")} · ${
              formatMinutes(queueMinutes)
            }`}
          seeAll="the queue"
          onSeeAll={() => onSeeAll("queue")}
        >
          {queue.length
            ? (
              <>
                <ol class="home-episodes">{queue.map(row)}</ol>
                <More
                  count={queueCount - queue.length}
                  of="the queue"
                  onSeeAll={() => onSeeAll("queue")}
                />
              </>
            )
            : (
              <p class="section-empty">
                Nothing up next. Add episodes from your Inbox or a show’s page.
              </p>
            )}
        </Section>

        <Section
          id="home-inbox-h"
          title="Inbox"
          detail={newCount > 0 && <span class="new-count">{newCount} new</span>}
          seeAll="the Inbox"
          onSeeAll={() => onSeeAll("inbox")}
        >
          {inbox.length
            ? (
              <>
                <ul class="home-episodes">{inbox.map(row)}</ul>
                <More
                  count={inboxCount - inbox.length}
                  of="the Inbox"
                  onSeeAll={() => onSeeAll("inbox")}
                />
              </>
            )
            : (
              <p class="section-empty">
                No episodes yet. New ones from your shows will land here.
              </p>
            )}
        </Section>

        <Section
          id="home-shows-h"
          title="Your shows"
          detail={shows.length > 0 && pluralize(shows.length, "show")}
          seeAll="your shows"
          onSeeAll={() => onSeeAll("shows")}
        >
          {shows.length
            ? (
              <ul class="home-shows">
                {shows.map((s) => {
                  const n = newByShow.get(s.id) ?? 0;
                  return (
                    <li key={s.id}>
                      <a
                        class="show-tile"
                        href={`#show-${encodeURIComponent(s.id)}`}
                        onClick={(ev) => {
                          ev.preventDefault();
                          onOpenShow(s);
                        }}
                      >
                        <ShowArt show={s} class="tile">
                          {n > 0 && (
                            <span class="new-badge" aria-label={`${n} new`}>
                              {n}
                            </span>
                          )}
                        </ShowArt>
                        <div class="show-tile-name">{s.name}</div>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )
            : (
              <p class="section-empty">
                No shows yet. Find podcasts to follow on the Shows tab.
              </p>
            )}
        </Section>
      </main>
    </>
  );
}

/** A section of Home: its heading, a detail beside it, and "See all". */
function Section(
  { id, title, detail, seeAll, onSeeAll, children }: {
    id: string;
    title: string;
    detail?: ComponentChildren;
    /** What "See all" shows all of, for screen readers ("the queue"). */
    seeAll: string;
    onSeeAll: () => void;
    children: ComponentChildren;
  },
) {
  return (
    <section class="no-margin" aria-labelledby={id}>
      <div class="section-heading home-heading">
        <div class="heading-with-count">
          <h2 id={id}>{title}</h2>
          {detail && <span class="home-heading-detail">{detail}</span>}
        </div>
        <button
          type="button"
          class="transparent home-see-all"
          aria-label={`See all of ${seeAll}`}
          onClick={onSeeAll}
        >
          See all
        </button>
      </div>
      {children}
    </section>
  );
}

/**
 * Under a section's episodes, when the list it's from has more: how many
 * more, which opens the list.
 */
function More(
  { count, of, onSeeAll }: {
    count: number;
    /** What there are more in, for screen readers ("the Inbox"). */
    of: string;
    onSeeAll: () => void;
  },
) {
  if (count <= 0) return null;
  return (
    <button
      type="button"
      class="transparent home-more"
      aria-label={`${count} more in ${of}: see all`}
      onClick={onSeeAll}
    >
      <i>more_horiz</i>
      <span>{count} more</span>
    </button>
  );
}

/**
 * An episode on Home: the show's artwork, its name with the time left, and
 * the title on one line, which open it in the player; and a play button.
 */
function HomeEpisode(
  { episode: e, show, isNew, current, playing, onOpen, onPlay }: {
    episode: Episode;
    show: Show;
    isNew: boolean;
    current: boolean;
    playing: boolean;
    onOpen: () => void;
    onPlay: () => void;
  },
) {
  const isPlaying = current && playing;
  return (
    <li class="home-episode">
      <a
        class="home-episode-main"
        href={`#play-${e.id}`}
        aria-label={`Open in player: ${e.title}, ${show.name}`}
        onClick={(ev) => {
          ev.preventDefault();
          onOpen();
        }}
      >
        <ShowArt show={show} class="small" />
        <div class="episode-text">
          <div class="episode-meta">
            <span class="home-episode-show">{show.name}</span>
            <span aria-hidden="true">·</span>
            {e.progress > 0 && <ProgressMini progress={e.progress} />}
            <span>{timeLabel(e)}</span>
            {isNew && (
              <>
                <span aria-hidden="true">·</span>
                <span class="episode-new">New</span>
              </>
            )}
          </div>
          <div class="home-episode-title">{e.title}</div>
        </div>
      </a>
      <button
        type="button"
        class={current ? "circle sd-play current" : "circle sd-play"}
        aria-label={`${isPlaying ? "Pause" : "Play"} ${e.title}`}
        onClick={onPlay}
      >
        <i class="fill">{isPlaying ? "pause" : "play_arrow"}</i>
      </button>
    </li>
  );
}
