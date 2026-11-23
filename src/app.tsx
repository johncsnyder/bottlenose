import { Artwork, Inbox } from "./inbox.tsx";
import { timeLabel } from "./episodes.ts";
import { NowPlaying } from "./now_playing.tsx";
import {
  nowPlaying,
  openPlayer,
  playerOpen,
  playing,
  skip,
  togglePlay,
} from "./player.ts";
import { newCount, type Tab, tab } from "./state.ts";

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: "home", icon: "home", label: "Home" },
  { id: "queue", icon: "queue_music", label: "Queue" },
  { id: "inbox", icon: "inbox", label: "Inbox" },
  { id: "shows", icon: "grid_view", label: "Shows" },
  { id: "more", icon: "more_horiz", label: "More" },
];

/**
 * App shell: the current screen (its own header + scrolling `main`), then the
 * mini player and bottom navigation pinned below it. Now Playing opens over
 * everything.
 */
export function App() {
  return (
    <>
      {tab.value === "inbox" ? <Inbox /> : <Placeholder />}
      <MiniPlayer />
      <BottomNav />
      {playerOpen.value && <NowPlaying />}
    </>
  );
}

function BottomNav() {
  return (
    <nav class="bottom" aria-label="Main">
      {TABS.map((t) => {
        const active = tab.value === t.id;
        return (
          <a
            key={t.id}
            href={`#${t.id}`}
            class={active ? "active" : undefined}
            aria-current={active ? "page" : undefined}
            onClick={(ev) => {
              ev.preventDefault();
              tab.value = t.id;
            }}
          >
            <i>
              {t.icon}
              {t.id === "inbox" && newCount.value > 0 && (
                <span class="badge">{newCount.value}</span>
              )}
            </i>
            <span>{t.label}</span>
          </a>
        );
      })}
    </nav>
  );
}

function MiniPlayer() {
  const e = nowPlaying.value;
  if (!e) return null;
  return (
    <footer class="mini-player">
      <div class="mini-player-row">
        <a
          class="mini-player-info"
          href="#player"
          aria-label={`Open player: ${e.title}`}
          onClick={(ev) => {
            ev.preventDefault();
            openPlayer();
          }}
        >
          <Artwork episode={e} size="small" />
          <div class="mini-player-text">
            <div class="mini-player-title">{e.title}</div>
            <div class="mini-player-sub">{e.show} · {timeLabel(e)}</div>
          </div>
        </a>
        <button
          type="button"
          class="circle transparent"
          aria-label="Skip back 15 seconds"
          onClick={() => skip(-15)}
        >
          <i>replay</i>
        </button>
        <button
          type="button"
          class="circle large"
          aria-label={playing.value ? "Pause" : "Play"}
          onClick={togglePlay}
        >
          <i class="fill">{playing.value ? "pause" : "play_arrow"}</i>
        </button>
      </div>
      <div class="mini-player-progress">
        <span style={{ width: `${Math.round(e.progress * 100)}%` }} />
      </div>
    </footer>
  );
}

function Placeholder() {
  const t = TABS.find((t) => t.id === tab.value)!;
  return (
    <>
      <header class="screen-header">
        <h1>{t.label}</h1>
      </header>
      <main class="episode-list">
        <p class="empty">Coming soon.</p>
      </main>
    </>
  );
}
