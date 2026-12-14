import { type Episode, type NoteBlock, pluralize } from "../episodes.ts";
import type { Show } from "../shows.ts";
import { isPlayed } from "../episodes.ts";
import { EpisodeItem, EpisodeItemSkeleton } from "./episode_item.tsx";
import { EpisodeMenu } from "./episode_menu.tsx";
import { ExpandableText } from "./expandable_text.tsx";
import { pulseTappedIcon } from "./pulse.ts";
import { ShowArt } from "./show_art.tsx";
import { ShowMenu } from "./show_menu.tsx";

/**
 * A show's page: header, subscribe, description and the episode list. An
 * episode's "more" button opens its menu of actions over the screen, and
 * the header's opens the show's.
 */
export function ShowScreen(
  {
    show,
    author,
    description,
    descriptionOpen,
    subscribed,
    notifying,
    episodes,
    total,
    newestFirst,
    feed,
    currentId,
    playing,
    newIds,
    inboxIds,
    queuedIds,
    favoriteIds,
    downloading,
    menu,
    showMenu = false,
    savedIds,
    downloadingIds,
    onBack,
    onToggleSubscribe,
    onToggleNotify,
    onToggleDescription,
    onToggleSort,
    onShowMore,
    onRetry,
    onOpenEpisode,
    onPlay,
    onToggleDownload,
    onToggleInbox,
    onOpenMenu,
    onCloseMenu,
    onShareShow,
    unplayedCount,
    onMarkAllPlayed,
    onOpenShowMenu,
    onCloseShowMenu,
    onShare,
    onToggleQueue,
    onQueue,
    onTogglePlayed,
    onToggleFavorite,
  }: {
    show: Show;
    author?: string;
    /** The show's description, formatted like an episode's notes. */
    description?: NoteBlock[];
    /** The description is expanded past three lines. */
    descriptionOpen: boolean;
    subscribed: boolean;
    /** New-episode notifications are on. */
    notifying: boolean;
    /** The episodes to list, in order. */
    episodes: Episode[];
    /** How many episodes the show has; more than listed adds "Show more". */
    total: number;
    newestFirst: boolean;
    /**
     * Where loading the show's feed stands ("none" if it has no feed).
     * "unsupported": its host can't be read from in a browser, so trying
     * again won't help.
     */
    feed: "none" | "loading" | "error" | "unsupported" | "done";
    /** The episode loaded in the player. */
    currentId?: string;
    /** The player is playing. */
    playing: boolean;
    /** Episodes marked new. */
    newIds: ReadonlySet<string>;
    /**
     * Episodes in the Inbox. Leave unset when this show's episodes can't be
     * put there (it isn't subscribed to): the rows then have no Inbox button.
     */
    inboxIds?: ReadonlySet<string>;
    /** Episodes in the queue. */
    queuedIds: ReadonlySet<string>;
    favoriteIds: ReadonlySet<string>;
    /** Fraction downloaded, 0..1, by episode id, for running downloads. */
    downloading: ReadonlyMap<string, number>;
    /** The episode whose menu of actions is open, if any. */
    menu?: Episode;
    /** The show's own menu of actions is open. */
    showMenu?: boolean;
    /** Episodes whose audio is on the device. */
    savedIds: ReadonlySet<string>;
    /** Episodes being downloaded. */
    downloadingIds: { has(id: string): boolean };
    onBack: () => void;
    onToggleSubscribe: () => void;
    onToggleNotify: () => void;
    onToggleDescription: () => void;
    onToggleSort: () => void;
    onShowMore: () => void;
    /** Loads the feed again after an error. */
    onRetry: () => void;
    /** Opens the episode's own page. */
    onOpenEpisode: (e: Episode) => void;
    /** Plays the episode, or toggles play/pause when it's the current one. */
    onPlay: (e: Episode) => void;
    onToggleDownload: (e: Episode) => void;
    /** Adds the episode to the Inbox, or takes it out. */
    onToggleInbox: (e: Episode) => void;
    onOpenMenu: (e: Episode) => void;
    onCloseMenu: () => void;
    onShareShow: () => void;
    /** How many of all the show's episodes aren't played, for its menu. */
    unplayedCount: number;
    /** Marks every episode of the show played. */
    onMarkAllPlayed: () => void;
    onOpenShowMenu: () => void;
    onCloseShowMenu: () => void;
    onShare: (e: Episode) => void;
    onToggleQueue: (e: Episode) => void;
    /** Queues the episode to play next, or after everything else queued. */
    onQueue: (e: Episode, where: "next" | "last") => void;
    /** Marks the episode played, or unplayed if it already is. */
    onTogglePlayed: (e: Episode) => void;
    onToggleFavorite: (e: Episode) => void;
  },
) {
  /** For the menu's actions: closes it, then acts on its episode. */
  const fromMenu = (action: (e: Episode) => void) => () => {
    if (!menu) return;
    onCloseMenu();
    action(menu);
  };
  return (
    <>
      <header class="sub-header" onClick={pulseTappedIcon}>
        <button
          type="button"
          class="circle transparent"
          aria-label="Back"
          onClick={onBack}
        >
          <i>chevron_left</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Share show"
          onClick={onShareShow}
        >
          <i>share</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
          aria-haspopup="dialog"
          onClick={onOpenShowMenu}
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
            onClick={onToggleSubscribe}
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
            onClick={onToggleNotify}
          >
            <i class={notifying ? "fill" : undefined}>notifications</i>
          </button>
        </div>

        {!!description?.length && (
          <ExpandableText
            blocks={description}
            open={descriptionOpen}
            onToggle={onToggleDescription}
          />
        )}

        <section class="sd-episodes" aria-labelledby="sd-eps-h">
          <div class="sd-episodes-heading">
            <div class="heading-with-count">
              <h2 id="sd-eps-h">Episodes</h2>
              <span>{pluralize(total, "episode")}</span>
            </div>
            <button
              type="button"
              class="transparent sort-button"
              aria-label={`Sorted ${
                newestFirst ? "newest" : "oldest"
              } first. Tap to reverse.`}
              onClick={onToggleSort}
            >
              <i>sort</i>
              <span>{newestFirst ? "Newest first" : "Oldest first"}</span>
            </button>
          </div>
          <ul>
            {episodes.map((e) => (
              <EpisodeItem
                key={e.id}
                episode={e}
                isNew={newIds.has(e.id)}
                current={currentId === e.id}
                playing={playing}
                saved={savedIds.has(e.id)}
                downloading={downloadingIds.has(e.id)}
                onOpen={() => onOpenEpisode(e)}
                onPlay={() => onPlay(e)}
                onToggleDownload={() => onToggleDownload(e)}
                inInbox={inboxIds?.has(e.id)}
                onToggleInbox={() => onToggleInbox(e)}
                queued={queuedIds.has(e.id)}
                onToggleQueue={() => onToggleQueue(e)}
                onMore={() => onOpenMenu(e)}
              />
            ))}
          </ul>
          {total > episodes.length && (
            <button type="button" class="border sd-more" onClick={onShowMore}>
              Show more
            </button>
          )}
          {feed === "loading" && total === 0 && (
            // Pulsing placeholders stand in for the episodes to come.
            <ul role="status" aria-label="Loading episodes">
              <EpisodeItemSkeleton />
              <EpisodeItemSkeleton />
              <EpisodeItemSkeleton />
            </ul>
          )}
          {feed === "error" && (
            <p class="section-empty">
              {total
                ? "Couldn’t check for new episodes."
                : "Couldn’t load this show’s episodes."}{" "}
              <button type="button" class="sd-retry" onClick={onRetry}>
                Try again
              </button>
            </p>
          )}
          {feed === "unsupported" && (
            <p class="section-empty">
              The web version of Bottlenose doesn’t support this show.
            </p>
          )}
          {(feed === "done" || feed === "none") && total === 0 && (
            <p class="section-empty">No episodes yet.</p>
          )}
        </section>
      </main>

      {showMenu && (
        <ShowMenu
          show={show}
          author={author}
          subscribed={subscribed}
          notifying={notifying}
          onClose={onCloseShowMenu}
          onToggleSubscribe={() => {
            onCloseShowMenu();
            onToggleSubscribe();
          }}
          onToggleNotify={() => {
            onCloseShowMenu();
            onToggleNotify();
          }}
          onShare={() => {
            onCloseShowMenu();
            onShareShow();
          }}
          unplayed={unplayedCount}
          onMarkAllPlayed={() => {
            onCloseShowMenu();
            onMarkAllPlayed();
          }}
        />
      )}

      {menu && (
        <EpisodeMenu
          episode={menu}
          show={show}
          saved={savedIds.has(menu.id)}
          downloadProgress={downloading.get(menu.id)}
          downloadPending={downloadingIds.has(menu.id)}
          inInbox={inboxIds?.has(menu.id)}
          queued={queuedIds.has(menu.id)}
          played={isPlayed(menu)}
          favorite={favoriteIds.has(menu.id)}
          onClose={onCloseMenu}
          onPlay={fromMenu(onPlay)}
          onToggleDownload={fromMenu(onToggleDownload)}
          onShare={fromMenu(onShare)}
          onToggleInbox={inboxIds && fromMenu(onToggleInbox)}
          onQueueNext={fromMenu((e) => onQueue(e, "next"))}
          onQueueLast={fromMenu((e) => onQueue(e, "last"))}
          onRemoveFromQueue={fromMenu(onToggleQueue)}
          onTogglePlayed={fromMenu(onTogglePlayed)}
          onToggleFavorite={fromMenu(onToggleFavorite)}
        />
      )}
    </>
  );
}
