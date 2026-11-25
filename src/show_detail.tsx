import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import {
  type Episode,
  formatMinutes,
  formatPublished,
  isNew,
  isPlayed,
  isStarted,
  pluralize,
  timeLabel,
} from "./episodes.ts";
import type { Feed } from "./feed.ts";
import { loadShowFeed, toggleDownload, toggleSubscription } from "./library.ts";
import { back, pushView } from "./nav.ts";
import { nowPlaying, play, playing, togglePlay } from "./player.ts";
import { ShowArt } from "./show_art.tsx";
import type { Show } from "./shows.ts";
import {
  detailShow,
  downloading,
  episodesOfShow,
  notify,
  rememberShow,
  savedIds,
  subscriptions,
} from "./state.ts";

/** Episodes rendered at first; "Show more" adds this many more. */
const PAGE = 50;

/** Opens a show's page; the back button returns to where it was opened. */
export function openShow(show: Show): void {
  rememberShow(show);
  detailShow.value = show;
  pushView(() => (detailShow.value = undefined));
}

type FeedState =
  | { status: "none" | "loading" | "error" }
  | { status: "done"; feed: Feed };

/** Loads the show's feed (directory shows only) into the episode catalog. */
function useFeed(show: Show): [FeedState, () => void] {
  const [state, setState] = useState<FeedState>({ status: "none" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!show.feedUrl) return;
    let live = true;
    setState({ status: "loading" });
    loadShowFeed(show).then(
      (feed) => {
        if (live) setState({ status: "done", feed });
      },
      (err) => {
        console.warn("Feed failed to load", show.feedUrl, err);
        if (live) setState({ status: "error" });
      },
    );
    return () => {
      live = false;
    };
  }, [show.id, attempt]);
  return [state, () => setAttempt((n) => n + 1)];
}

/** Show page: header, subscribe, description and the episode list. */
export function ShowDetail({ show }: { show: Show }) {
  const [feedState, retry] = useFeed(show);
  const [newestFirst, setNewestFirst] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const feed = feedState.status === "done" ? feedState.feed : undefined;

  const subscribed = subscriptions.ids.value.has(show.id);
  const notifying = notify.ids.value.has(show.id);
  const author = show.author ?? feed?.author;
  const description = show.description ?? feed?.description ?? show.blurb;
  const all = episodesOfShow(show.id).sort((a, b) =>
    (b.publishedAt.getTime() - a.publishedAt.getTime()) *
    (newestFirst ? 1 : -1)
  );

  return (
    <>
      <header class="sub-header">
        <button
          type="button"
          class="circle transparent"
          aria-label="Back"
          onClick={back}
        >
          <i>chevron_left</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Share show"
        >
          <i>share</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
        >
          <i>more_vert</i>
        </button>
      </header>

      <main class="show-detail">
        <div class="sd-header">
          <ShowArt show={show} class="sd-art" />
          <div class="sd-titles">
            <h1>{show.name}</h1>
            {author && <div class="sd-author">{author}</div>}
            <div class="sd-meta">
              {show.cadence
                ? `${show.category} · ${show.cadence}`
                : show.category}
            </div>
          </div>
        </div>

        <div class="sd-actions">
          <button
            type="button"
            class={subscribed ? "sd-subscribe on" : "sd-subscribe"}
            aria-pressed={subscribed}
            onClick={() => toggleSubscription(show)}
          >
            <i>{subscribed ? "check" : "add"}</i>
            <span>{subscribed ? "Subscribed" : "Subscribe"}</span>
          </button>
          <button
            type="button"
            class={notifying ? "circle sd-bell on" : "circle sd-bell"}
            aria-label={notifying
              ? "Turn off new episode notifications"
              : "Notify me about new episodes"}
            aria-pressed={notifying}
            onClick={() => notify.toggle(show.id)}
          >
            <i class={notifying ? "fill" : undefined}>notifications</i>
          </button>
        </div>

        {description && <Description text={description} />}

        <section class="sd-episodes" aria-labelledby="sd-eps-h">
          <div class="sd-episodes-heading">
            <div class="heading-with-count">
              <h2 id="sd-eps-h">Episodes</h2>
              <span>{pluralize(all.length, "episode")}</span>
            </div>
            <button
              type="button"
              class="transparent sort-button"
              aria-label={`Sorted ${
                newestFirst ? "newest" : "oldest"
              } first. Tap to reverse.`}
              onClick={() => setNewestFirst(!newestFirst)}
            >
              <i>sort</i>
              <span>{newestFirst ? "Newest first" : "Oldest first"}</span>
            </button>
          </div>
          <ul>
            {all.slice(0, shown).map((e) => (
              <EpisodeItem key={e.id} episode={e} />
            ))}
          </ul>
          {all.length > shown && (
            <button
              type="button"
              class="border sd-more"
              onClick={() => setShown(shown + PAGE)}
            >
              Show more episodes
            </button>
          )}
          {feedState.status === "loading" && all.length === 0 && (
            <p class="section-empty">Loading episodes…</p>
          )}
          {feedState.status === "error" && (
            <p class="section-empty">
              {all.length
                ? "Couldn’t check for new episodes."
                : "Couldn’t load this show’s episodes."}{" "}
              <button
                type="button"
                class="sd-retry"
                onClick={retry}
              >
                Try again
              </button>
            </p>
          )}
          {feedState.status !== "loading" && feedState.status !== "error" &&
            all.length === 0 && <p class="section-empty">No episodes yet.</p>}
        </section>
      </main>
    </>
  );
}

/** Description clamped to three lines, with "Show more" if it overflows. */
function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const p = ref.current;
    if (p && !open) setOverflows(p.scrollHeight > p.clientHeight + 1);
  }, [text, open]);
  return (
    <div class="sd-description">
      <p ref={ref} class={open ? "open" : undefined}>{text}</p>
      {(overflows || open) && (
        <button
          type="button"
          class="sd-desc-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

function EpisodeItem({ episode: e }: { episode: Episode }) {
  const isCurrent = nowPlaying.value?.id === e.id;
  const isPlaying = isCurrent && playing.value;
  const played = isPlayed(e) && !isCurrent;
  const downloaded = savedIds.value.has(e.id);
  const isDownloading = downloading.value.has(e.id);
  return (
    <li class={played ? "sd-episode played" : "sd-episode"}>
      <div class="sd-ep-date">
        {formatPublished(e.publishedAt)} · {formatMinutes(e.minutes)}
        {isNew(e) && <span class="sd-new">New</span>}
      </div>
      <div class="sd-ep-title">{e.title}</div>
      {e.blurb && <div class="sd-ep-summary">{e.blurb}</div>}
      <div class="sd-ep-actions">
        <button
          type="button"
          class={isCurrent ? "sd-pill current" : "sd-pill"}
          aria-label={`${isPlaying ? "Pause" : "Play"} ${e.title}`}
          onClick={() => (isCurrent ? togglePlay() : play(e))}
        >
          <i class="fill">{isPlaying ? "pause" : "play_arrow"}</i>
          <span>{isPlaying ? "Playing" : timeLabel(e)}</span>
        </button>
        {isStarted(e) && (
          <span class="progress-mini" aria-hidden="true">
            <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
          </span>
        )}
        <span class="max" />
        <button
          type="button"
          class={downloaded
            ? "circle sd-download on"
            : "circle transparent sd-download"}
          aria-label={`${
            downloaded ? "Remove download" : "Download"
          }: ${e.title}`}
          aria-pressed={downloaded}
          aria-busy={isDownloading}
          onClick={() => void toggleDownload(e)}
        >
          <i>
            {downloaded ? "check" : isDownloading ? "downloading" : "download"}
          </i>
        </button>
        <button
          type="button"
          class="circle sd-ep-more"
          aria-label={`More options for ${e.title}`}
        >
          <i>more_vert</i>
        </button>
      </div>
    </li>
  );
}
