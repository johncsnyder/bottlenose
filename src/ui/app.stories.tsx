import type { Meta, StoryObj } from "@storybook/preact-vite";
import { type Episode, groupByRecency } from "../episodes.ts";
import { BottomNav } from "./bottom_nav.tsx";
import { InboxScreen } from "./inbox_screen.tsx";
import { MiniPlayer } from "./mini_player.tsx";
import { NowPlayingScreen } from "./now_playing_screen.tsx";
import { EPISODE, EPISODES, showOf, TABS } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

const noop = () => {};

/**
 * How the app shell stacks the pieces: a screen, then the mini player and
 * bottom navigation pinned below it. These are fixed pictures; the pieces'
 * own stories are the interactive ones.
 */
const meta: Meta = { title: "App/Shell", decorators: [phone] };
export default meta;

const nav = <BottomNav tabs={TABS} active="inbox" onSelect={noop} />;

/** The Inbox with the mini player and navigation below it. */
const inboxShell = (menu?: Episode) => (
  <>
    <InboxScreen
      newCount={5}
      refreshing={false}
      filter="all"
      groups={groupByRecency(EPISODES)}
      hasOlder={false}
      showOf={showOf}
      newIds={new Set(["e1", "e2"])}
      savedIds={new Set(["e3", "e6"])}
      downloading={new Map()}
      pendingIds={new Set()}
      archivedIds={new Set()}
      menu={menu}
      onRefresh={noop}
      onOpenSearch={noop}
      onSearch={noop}
      onCloseSearch={noop}
      onFilter={noop}
      onShowOlder={noop}
      onOpenEpisode={noop}
      onOpenMenu={noop}
      onCloseMenu={noop}
      onPlay={noop}
      onToggleDownload={noop}
      onShare={noop}
      onRemoveFromInbox={noop}
      onToggleQueue={noop}
      onQueue={noop}
      onOpenShow={noop}
      onTogglePlayed={noop}
      onToggleFavorite={noop}
      onToggleArchive={noop}
      queuedIds={new Set()}
      favoriteIds={new Set()}
      onSelectStart={noop}
      onToggleSelect={noop}
      onClearSelection={noop}
      onOpenSelectionMenu={noop}
      onToggleDownloadSelected={noop}
      onToggleArchiveSelected={noop}
      onToggleQueueSelected={noop}
      onTogglePlayedSelected={noop}
      onRemoveSelectedFromInbox={noop}
      downloadCount={0}
      filterCount={0}
      unplayedCount={0}
      unarchivedCount={0}
      onMarkAllPlayed={() => {}}
      onArchiveAll={() => {}}
      onOpenInboxMenu={() => {}}
      onRemoveDownloads={() => {}}
    />
    <MiniPlayer
      episode={EPISODE}
      show={showOf(EPISODE)}
      playing
      buffering={false}
      onOpen={noop}
      onTogglePlay={noop}
    />
    {nav}
  </>
);

/** A screen with the mini player and navigation below it. */
export const ScreenWithPlayer: StoryObj = { render: () => inboxShell() };

/**
 * An episode's menu covers the whole app, mini player and navigation
 * included: none of its actions may end up underneath them.
 */
export const EpisodeMenuOpen: StoryObj = {
  render: () => inboxShell(EPISODES[0]),
};

/** Now Playing takes the place of the screen and mini player; the nav stays. */
export const NowPlayingOpen: StoryObj = {
  render: () => (
    <>
      <NowPlayingScreen
        episode={EPISODE}
        show={showOf(EPISODE)}
        favorite={false}
        playing
        buffering={false}
        speed={1}
        position={432}
        duration={960}
        hasNext
        onOpenSleep={() => {}}
        onShare={() => {}}
        onOpenMenu={() => {}}
        onClose={noop}
        onToggleFavorite={noop}
        onOpenShow={noop}
        onOpenEpisode={noop}
        onScrub={noop}
        onScrubEnd={noop}
        onSkip={noop}
        onOpenSpeed={noop}
        onTogglePlay={noop}
        onNext={noop}
      />
      {nav}
    </>
  ),
};
