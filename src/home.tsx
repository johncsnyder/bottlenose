import { type Episode, matchesFilter } from "./episodes.ts";
import {
  cue,
  nowPlaying,
  openPlayer,
  play,
  playing,
  togglePlay,
  upNextList,
} from "./player.ts";
import { openShow } from "./show_detail.tsx";
import type { Show } from "./shows.ts";
import {
  archived,
  findShow,
  inbox,
  newByShow,
  newCount,
  newIds,
  savedIds,
  showOf,
  subscriptions,
  tab,
} from "./state.ts";
import { HomeScreen } from "./ui/home_screen.tsx";

/** How many episodes of the queue and of the Inbox Home lists. */
const QUEUE_SHOWN = 2;
const INBOX_SHOWN = 3;

/** Minutes of an episode still to play. */
const minutesLeft = (e: Episode) => Math.round(e.minutes * (1 - e.progress));

/** The Home tab: the start of the queue, the newest of the Inbox, the shows. */
export function Home() {
  const upNext = upNextList.value;
  const newest = inbox.value
    .filter((e) => matchesFilter(e, "all", savedIds.value, archived.ids.value))
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const currentId = nowPlaying.value?.id;
  return (
    <HomeScreen
      queue={upNext.slice(0, QUEUE_SHOWN)}
      queueCount={upNext.length}
      queueMinutes={upNext.reduce((sum, e) => sum + minutesLeft(e), 0)}
      inbox={newest.slice(0, INBOX_SHOWN)}
      inboxCount={newest.length}
      newCount={newCount.value}
      newIds={newIds.ids.value}
      shows={[...subscriptions.ids.value]
        .map(findShow)
        .filter((s): s is Show => !!s)}
      newByShow={newByShow.value}
      showOf={showOf}
      currentId={currentId}
      playing={playing.value}
      onOpenEpisode={(e) => {
        // Shows it in Now Playing; it starts when the user presses play.
        cue(e);
        openPlayer();
      }}
      onPlay={(e) => (e.id === currentId ? togglePlay() : play(e))}
      onOpenShow={openShow}
      onSeeAll={(section) => (tab.value = section)}
    />
  );
}
