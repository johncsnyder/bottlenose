import { signal } from "@preact/signals";
import { detectAds, setDetectAds, setSkipAds, skipAds } from "./ad_marks.ts";
import { removeOnArchive, setRemoveOnArchive } from "./archive.ts";
import {
  autoDownload,
  autoDownloadWifi,
  canTellWifi,
  setAutoDownload,
  setAutoDownloadWifi,
} from "./auto_download.ts";
import {
  REFRESH_CHOICES,
  refreshEvery,
  setRefreshEvery,
} from "./auto_refresh.ts";
import { canNotify, noticesOn, setNoticesOn } from "./episode_notices.ts";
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
import { clearDebugLog, debugLog, debugLogText, logTime } from "./debug_log.ts";
import { dismissNotice, notice, showNotice } from "./library.ts";
import { back, backToRoot, pushView } from "./nav.ts";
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
import { DebugLogScreen } from "./ui/debug_log_screen.tsx";
import { MoreScreen } from "./ui/more_screen.tsx";
import { Toast } from "./ui/toast.tsx";
import { TransferScreen } from "./ui/transfer_screen.tsx";
import { setTheme, theme } from "./theme.ts";
import {
  backUp,
  backupSection,
  cancelRestore,
  chooseRestore,
  exportSubscriptions,
  importSubscriptions,
  openTransfer,
  opmlSection,
  pendingRestore,
  restore,
  restoreQuestion,
  showCount,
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

/** The debug log's page is open (over More). The back button closes it. */
const debugLogOpen = signal(false);

/** Copies the whole log, under which app and version it's the log of. */
async function copyDebugLog(): Promise<void> {
  const text = debugLogText(`Bottlenose ${VERSION}${BETA ? " beta" : ""}`);
  try {
    await navigator.clipboard.writeText(text);
    showNotice("Log copied");
  } catch {
    showNotice("Couldn’t copy the log");
  }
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
      if (backupSection.open.value) {
        return (
          <TransferScreen
            onBack={back}
            section={{
              title: "Backup & restore",
              intro: "Back up your app data. Downloaded audio not included.",
              exportLabel: "Create backup",
              importLabel: "Restore from a backup",
              exportFirst: true,
              canExport: showCount.value > 0,
              busy: backupSection.busy.value,
              result: backupSection.result.value,
              onExport: () => void backUp(),
              confirm: pendingRestore.value && {
                message: restoreQuestion(pendingRestore.value),
                label: "Confirm",
                onConfirm: () => void restore(),
                onCancel: cancelRestore,
              },
              onImport: (file) => void chooseRestore(file),
            }}
          />
        );
      }
      if (opmlSection.open.value) {
        return (
          <TransferScreen
            onBack={back}
            section={{
              title: "OPML import & export",
              intro:
                "Transfer your subscriptions between supported podcast apps via OPML format.",
              importLabel: "OPML import",
              exportLabel: "OPML export",
              canExport: showCount.value > 0,
              busy: opmlSection.busy.value,
              result: opmlSection.result.value,
              onExport: () => void exportSubscriptions(),
              onImport: (file) => void importSubscriptions(file),
            }}
          />
        );
      }
      if (debugLogOpen.value) {
        return (
          <DebugLogScreen
            lines={debugLog.value.map((e) => ({
              time: logTime(e.at),
              level: e.level,
              text: e.text,
            })).reverse()}
            onBack={back}
            onCopy={() => void copyDebugLog()}
            onClear={clearDebugLog}
          />
        );
      }
      return (
        <MoreScreen
          version={VERSION}
          beta={BETA}
          theme={theme.value}
          onTheme={setTheme}
          autoDownload={autoDownload.value}
          onAutoDownload={setAutoDownload}
          autoDownloadWifi={canTellWifi ? autoDownloadWifi.value : undefined}
          onAutoDownloadWifi={setAutoDownloadWifi}
          removeOnArchive={removeOnArchive.value}
          onRemoveOnArchive={setRemoveOnArchive}
          refreshEvery={refreshEvery.value}
          refreshChoices={REFRESH_CHOICES}
          onRefreshEvery={setRefreshEvery}
          notices={canNotify ? noticesOn.value : undefined}
          onNotices={setNoticesOn}
          detectAds={detectAds.value}
          onDetectAds={setDetectAds}
          skipAds={skipAds.value}
          onSkipAds={setSkipAds}
          onOpenBackup={() => openTransfer(backupSection)}
          onOpenOpml={() => openTransfer(opmlSection)}
          onOpenDebugLog={() => {
            debugLogOpen.value = true;
            pushView(() => (debugLogOpen.value = false));
          }}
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

/**
 * A passing message (a failed download; an episode archived, with a way to
 * undo it), above the mini player and nav.
 */
function Notice() {
  const said = notice.value;
  if (!said) return null;
  const { message, action } = said;
  return (
    <Toast
      message={message}
      action={action?.label}
      // Done once: the notice goes as it's done.
      onAction={() => {
        dismissNotice();
        action?.run();
      }}
    />
  );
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
