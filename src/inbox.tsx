import { useState } from "preact/hooks";
import { groupByRecency, matchesFilter } from "./episodes.ts";
import {
  refreshing,
  refreshNote,
  refreshSubscriptions,
  toggleDownload,
} from "./library.ts";
import { cue, openPlayer } from "./player.ts";
import {
  downloading,
  filter,
  INBOX_DAYS,
  inboxAll,
  inboxWithin,
  newCount,
  savedIds,
  showOf,
} from "./state.ts";
import { InboxScreen } from "./ui/inbox_screen.tsx";

/**
 * The Inbox tab: episodes from subscribed shows. Lists the last two weeks;
 * asking for older ones widens the window.
 */
export function Inbox() {
  const [days, setDays] = useState(INBOX_DAYS);
  const saved = savedIds.value;
  const shown = inboxWithin(days);
  const hasOlder = shown.length < inboxAll.value.length;

  /** Widens the window by two weeks at a time until it adds an episode. */
  const showOlder = () => {
    let next = days;
    do next += INBOX_DAYS; while (
      inboxWithin(next).length === shown.length &&
      inboxWithin(next).length < inboxAll.value.length
    );
    setDays(next);
  };

  return (
    <InboxScreen
      newCount={newCount.value}
      refreshing={refreshing.value}
      note={refreshNote.value}
      filter={filter.value}
      groups={groupByRecency(
        shown.filter((e) => matchesFilter(e, filter.value, saved)),
      )}
      hasOlder={hasOlder}
      showOf={showOf}
      savedIds={saved}
      downloading={downloading.value}
      onRefresh={() => void refreshSubscriptions()}
      onFilter={(f) => (filter.value = f)}
      onShowOlder={showOlder}
      onOpenEpisode={(e) => {
        // Shows it in Now Playing; it starts when the user presses play.
        cue(e);
        openPlayer();
      }}
      onToggleDownload={(e) => void toggleDownload(e)}
    />
  );
}
