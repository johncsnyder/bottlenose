import { useState } from "preact/hooks";
import { downloadAll, NOTICE_MS, showNotice } from "./library.ts";
import { back, backThen, pushView } from "./nav.ts";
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
import {
  downloading,
  pendingDownloads,
  queue,
  savedIds,
  showOf,
} from "./state.ts";
import { QueueScreen } from "./ui/queue_screen.tsx";

/** Empties the queue, with a notice that offers to put it back. */
function clearWithUndo(): void {
  const was = [...queue.ids.value];
  if (!was.length) return;
  clearQueue();
  showNotice("Queue cleared", NOTICE_MS, {
    label: "Undo",
    // Put back to play ahead of anything queued since.
    run: () => queue.set([...new Set([...queue.ids.value, ...was])]),
  });
}

/** The Queue tab: the episode in the player and those lined up after it. */
export function QueueTab() {
  // The queue's own menu is open. Android's back button closes it.
  const [menu, setMenu] = useState(false);
  const items = upNextList.value;
  return (
    <QueueScreen
      current={nowPlaying.value}
      playing={playing.value}
      buffering={buffering.value}
      items={items}
      savedIds={savedIds.value}
      downloading={downloading.value}
      pendingIds={pendingDownloads.value}
      showOf={showOf}
      menu={menu}
      onOpenMenu={() => {
        setMenu(true);
        pushView(() => setMenu(false));
      }}
      onCloseMenu={() => back()}
      // Those already saved, or on their way, are passed over.
      onDownloadAll={() => backThen(() => void downloadAll(items))}
      onOpenPlayer={openPlayer}
      onTogglePlay={togglePlay}
      onEject={eject}
      onPlay={play}
      onRemove={removeFromQueue}
      onMove={moveInQueue}
      onClear={() => backThen(clearWithUndo)}
    />
  );
}
