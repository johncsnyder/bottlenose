import {
  buffering,
  clearQueue,
  eject,
  moveInQueue,
  nowPlaying,
  openPlayer,
  play,
  playing,
  removeFromQueue,
  togglePlay,
  upNextList,
} from "./player.ts";
import { downloading, pendingDownloads, savedIds, showOf } from "./state.ts";
import { QueueScreen } from "./ui/queue_screen.tsx";

/** The Queue tab: the episode in the player and those lined up after it. */
export function QueueTab() {
  return (
    <QueueScreen
      current={nowPlaying.value}
      playing={playing.value}
      buffering={buffering.value}
      items={upNextList.value}
      savedIds={savedIds.value}
      downloading={downloading.value}
      pendingIds={pendingDownloads.value}
      showOf={showOf}
      onOpenPlayer={openPlayer}
      onTogglePlay={togglePlay}
      onEject={eject}
      onPlay={play}
      onRemove={removeFromQueue}
      onMove={moveInQueue}
      onClear={clearQueue}
    />
  );
}
