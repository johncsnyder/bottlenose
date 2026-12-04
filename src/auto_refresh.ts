/**
 * Refreshing by itself, on a schedule chosen in More (every hour, unless
 * changed or turned off).
 *
 * While the app is open, it refreshes when one is due: as it opens, as it
 * comes back into view, and as time passes with it in view.
 *
 * While it isn't in view, the Android and iOS apps have new episodes looked
 * for in the background (RefreshWorker.java, BackgroundRefresh.swift) and
 * tell of them. That isn't a refresh: the episodes come into the Inbox when
 * the app is next opened and does one. It only has something to do for shows
 * with their bell on, since telling of new episodes is all it does. It is
 * told here what to look at and how often, whenever that changes.
 *
 * How often is the least wait between looks. Android keeps close to it; iOS
 * looks when it sees fit, more often the more the app is used.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { PluginListenerHandle } from "@capacitor/core";
import { effect, signal } from "@preact/signals";
import { noticesOn, openEpisodeNotice } from "./episode_notices.ts";
import { refreshedAt, refreshing, refreshSubscriptions } from "./library.ts";
import { catalog, notify, savedShows, subscriptions } from "./state.ts";
import * as store from "./store.ts";

/** How often to refresh, in minutes, with what to call it. 0 is never. */
export const REFRESH_CHOICES: { minutes: number; label: string }[] = [
  { minutes: 0, label: "Off" },
  { minutes: 30, label: "Every 30 minutes" },
  { minutes: 60, label: "Every hour" },
  { minutes: 180, label: "Every 3 hours" },
  { minutes: 360, label: "Every 6 hours" },
  { minutes: 720, label: "Every 12 hours" },
  { minutes: 1440, label: "Once a day" },
];

const KEY = "refreshEvery";
/** Minutes between refreshes; 0 for none. */
export const refreshEvery = signal(60);

export function setRefreshEvery(minutes: number): void {
  if (!REFRESH_CHOICES.some((c) => c.minutes === minutes)) return;
  refreshEvery.value = minutes;
  void store.set(KEY, minutes);
}

/** How often to see whether a refresh is due, while the app is in view. */
const LOOK_MS = 60_000;

/** Refreshes if one is due, and the app is in view to show for it. */
function refreshIfDue(): void {
  const minutes = refreshEvery.value;
  if (minutes <= 0 || refreshing.value) return;
  if (document.visibilityState !== "visible" || !navigator.onLine) return;
  if (Date.now() - refreshedAt.value < minutes * 60_000) return;
  // Without the notice of how it went: nobody asked.
  void refreshSubscriptions({ quiet: true });
}

interface RefreshPlugin {
  configure(config: {
    minutes: number;
    /** New episodes are told of at all. */
    notify: boolean;
    shows: {
      id: string;
      name: string;
      feedUrl: string;
      bell: boolean;
      /** When the newest episode known came out (ms). */
      since: number;
    }[];
  }): Promise<void>;
  addListener(
    event: "open",
    listener: (event: { episodeId: string }) => void,
  ): Promise<PluginListenerHandle>;
}

/** Keeps the background's looking in step with the app, in the apps. */
function startBackground(ready: Promise<unknown>): void {
  const plugin = registerPlugin<RefreshPlugin>("Refresh");
  // (From the Android app. In the iOS app a tap on one of the background's
  // notifications is heard as a tap on one of the app's own is: see
  // episode_notices.ts.)
  void plugin.addListener("open", ({ episodeId }) => {
    void ready.then(() => openEpisodeNotice(episodeId));
  });
  let sent = "";
  void ready.then(() => {
    effect(() => {
      // Again after each refresh, for the newest episodes it knows of. (Not
      // whenever the episodes change: they do all through playing one.)
      refreshedAt.value;
      const episodes = catalog.peek();
      const config = {
        minutes: refreshEvery.value,
        notify: noticesOn.value,
        shows: [...savedShows.value.values()]
          .filter((s) => s.feedUrl && subscriptions.ids.value.has(s.id))
          .map((s) => ({
            id: s.id,
            name: s.name,
            feedUrl: s.feedUrl!,
            bell: notify.ids.value.has(s.id),
            since: (episodes.get(s.id) ?? []).reduce(
              (newest, e) => Math.max(newest, e.publishedAt.getTime()),
              0,
            ),
          })),
      };
      const said = JSON.stringify(config);
      if (said === sent) return;
      sent = said;
      plugin.configure(config).catch((err) =>
        console.warn("Background refresh:", err)
      );
    });
  });
}

/**
 * Starts refreshing on the schedule. `ready` resolves once the app's shows
 * and episodes are loaded.
 */
export async function startAutoRefresh(ready: Promise<unknown>): Promise<void> {
  // The apps look for episodes in the background; a web page can't.
  if (Capacitor.isNativePlatform()) startBackground(ready);
  const saved = await store.get<number>(KEY).catch(() => undefined);
  if (saved !== undefined && REFRESH_CHOICES.some((c) => c.minutes === saved)) {
    refreshEvery.value = saved;
  }
  await ready;
  refreshIfDue();
  setInterval(refreshIfDue, LOOK_MS);
  document.addEventListener("visibilitychange", refreshIfDue);
}
