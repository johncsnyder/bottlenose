import { toggleDownload } from "./library.ts";
import { back, backThen, pushView } from "./nav.ts";
import {
  nowPlaying,
  play,
  playing,
  togglePlay,
  togglePlayed,
  toggleQueued,
} from "./player.ts";
import { shareEpisode } from "./share.ts";
import { openShow } from "./show_detail.tsx";
import type { Episode } from "./episodes.ts";
import {
  detailEpisodeId,
  detailShow,
  downloading,
  favorites,
  findEpisode,
  newIds,
  pendingDownloads,
  queue,
  savedIds,
  showOf,
} from "./state.ts";
import { EpisodeScreen } from "./ui/episode_screen.tsx";

/** Opens an episode's page; the back button returns to where it was opened. */
export function openEpisode(e: Episode): void {
  detailEpisodeId.value = e.id;
  pushView(() => (detailEpisodeId.value = undefined));
}

/** An episode's page, for the episode in `detailEpisodeId`. */
export function EpisodeDetail() {
  const e = findEpisode(detailEpisodeId.value);
  if (!e) return null;
  const show = showOf(e);
  const current = nowPlaying.value?.id === e.id;
  return (
    <EpisodeScreen
      episode={e}
      show={show}
      isNew={newIds.ids.value.has(e.id)}
      current={current}
      playing={playing.value}
      saved={savedIds.value.has(e.id)}
      // One waiting its turn shows as a download at 0%.
      downloadProgress={downloading.value.get(e.id) ??
        (pendingDownloads.value.has(e.id) ? 0 : undefined)}
      queued={queue.ids.value.has(e.id)}
      favorite={favorites.ids.value.has(e.id)}
      onBack={back}
      onShare={() => void shareEpisode(e, show)}
      onOpenShow={() => {
        // Usually opened from the show's page, which is right underneath.
        if (detailShow.value?.id === show.id) back();
        else backThen(() => openShow(show));
      }}
      onPlay={() => (current ? togglePlay() : play(e))}
      onToggleDownload={() => void toggleDownload(e)}
      onToggleQueue={() => toggleQueued(e)}
      onTogglePlayed={() => togglePlayed(e)}
      onToggleFavorite={() => favorites.toggle(e.id)}
    />
  );
}
