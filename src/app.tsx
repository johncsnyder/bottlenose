import { EpisodeDetail } from "./episode_detail.tsx";
import { Home } from "./home.tsx";
import { Inbox } from "./inbox.tsx";
import { NowPlaying } from "./now_playing.tsx";
import { QueueTab } from "./queue.tsx";
import {
  buffering,
  nowPlaying,
  openPlayer,
  playerOpen,
  playing,
  togglePlay,
} from "./player.ts";
import { notice } from "./library.ts";
import { back, backToRoot } from "./nav.ts";
import { ShowDetail } from "./show_detail.tsx";
import { ShowsTab } from "./shows_tab.tsx";
import {
  detailEpisodeId,
  detailShow,
  newCount,
  showOf,
  type Tab,
  tab,
} from "./state.ts";
import { BottomNav, type NavTab } from "./ui/bottom_nav.tsx";
import { MiniPlayer } from "./ui/mini_player.tsx";
import { MoreScreen } from "./ui/more_screen.tsx";
import { Toast } from "./ui/toast.tsx";
import { TransferScreen } from "./ui/transfer_screen.tsx";
import { setTheme, theme } from "./theme.ts";
import {
  exportCount,
  exportSubscriptions,
  importing,
  importSubscriptions,
  openTransfer,
  transferOpen,
  transferResult,
} from "./transfer.ts";
import { BETA, VERSION } from "./version.ts";

const TABS: NavTab<Tab>[] = [
  { id: "home", icon: "home", label: "Home" },
  { id: "queue", icon: "queue_music", label: "Queue" },
  { id: "inbox", icon: "inbox", label: "Inbox" },
  { id: "shows", icon: "grid_view", label: "Shows" },
  { id: "more", icon: "more_horiz", label: "More" },
];

/**
 * App shell: the current screen (its own header + scrolling `main`), then the
 * mini player and bottom navigation pinned below it. Now Playing takes the
 * place of the screen and mini player; the nav stays visible.
 *
 * The components here and in the files beside this one hold no markup of
 * their own: each reads app state and passes it, with callbacks, to a
 * component in ui/.
 */
export function App() {
  return (
    <>
      {playerOpen.value
        ? (
          <>
            <NowPlaying />
            <Notice />
          </>
        )
        : (
          <>
            <Screen />
            <Notice />
            <Mini />
          </>
        )}
      <Nav />
    </>
  );
}

function Screen() {
  // An episode's page opens over whatever it was opened from.
  if (detailEpisodeId.value) {
    return <EpisodeDetail key={detailEpisodeId.value} />;
  }
  const show = detailShow.value;
  if (show) return <ShowDetail key={show.id} show={show} />;
  switch (tab.value) {
    case "inbox":
      return <Inbox />;
    case "shows":
      return <ShowsTab />;
    case "queue":
      return <QueueTab />;
    case "home":
      return <Home />;
    case "more":
      if (transferOpen.value) {
        return (
          <TransferScreen
            count={exportCount.value}
            importing={importing.value}
            result={transferResult.value}
            onBack={back}
            onExport={() => void exportSubscriptions()}
            onImport={(file) => void importSubscriptions(file)}
          />
        );
      }
      return (
        <MoreScreen
          version={VERSION}
          beta={BETA}
          theme={theme.value}
          onTheme={setTheme}
          onOpenTransfer={openTransfer}
        />
      );
  }
}

function Nav() {
  return (
    <BottomNav
      tabs={TABS.map((t) =>
        t.id === "inbox" ? { ...t, badge: newCount.value } : t
      )}
      active={tab.value}
      onSelect={(id) => {
        // Switching tabs closes Now Playing, show pages and "See all".
        backToRoot();
        tab.value = id;
      }}
    />
  );
}

/** A passing message (a failed download), above the mini player and nav. */
function Notice() {
  return notice.value ? <Toast message={notice.value} /> : null;
}

function Mini() {
  const e = nowPlaying.value;
  if (!e) return null;
  // The Queue screen shows the episode in the player itself.
  if (tab.value === "queue" && !detailShow.value && !detailEpisodeId.value) {
    return null;
  }
  return (
    <MiniPlayer
      episode={e}
      show={showOf(e)}
      playing={playing.value}
      buffering={buffering.value}
      onOpen={openPlayer}
      onTogglePlay={togglePlay}
    />
  );
}
