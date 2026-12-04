/**
 * Notifications of new episodes, in the Android and iOS apps: one for each
 * episode a refresh brings into the Inbox, of the shows whose bell is on (on
 * a show's page), unless they've been turned off altogether (in More).
 * Tapping one opens the app at that episode in Now Playing, without starting
 * it.
 *
 * They are the app's own (made on the device), not sent from a server. While
 * the app isn't in view they are made by its looking for new episodes in the
 * background (see auto_refresh.ts), and a tap on one of those comes here too.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { signal } from "@preact/signals";
import type { Episode } from "./episodes.ts";
import { cue, openPlayer } from "./player.ts";
import { findEpisode, findShow, notify } from "./state.ts";
import * as store from "./store.ts";

/** The channel they are posted on: what Android's settings call them. (iOS has none.) */
const CHANNEL = "new-episodes";
/** Bundles them together, in Android's notification shade and on iOS. */
const GROUP = "new-episodes";
/** The icon in the status bar (the dolphin, as for playback). */
const ICON = "ic_playback_notification";

const native = Capacitor.isNativePlatform();

/** Whether this is somewhere new episodes can be told of (the apps). */
export const canNotify = native;

const KEY = "notices";
/**
 * New episodes are told of at all: the switch in More, over every show's
 * bell. On unless turned off.
 */
export const noticesOn = signal(true);

export function setNoticesOn(on: boolean): void {
  noticesOn.value = on;
  void store.set(KEY, on);
  if (on) askToNotify();
}

/** A number for an episode's notification, the same each time: Android wants one. */
function numberFor(episodeId: string): number {
  let hash = 0;
  for (const ch of episodeId) hash = (hash * 31 + ch.codePointAt(0)!) | 0;
  return Math.abs(hash);
}

/**
 * Asks for leave to notify, if it hasn't been given or refused: when a
 * show's bell is turned on, which is when the user is asking to be told.
 */
export function askToNotify(): void {
  if (!native) return;
  LocalNotifications.requestPermissions().catch((err) =>
    console.warn("Notification permission:", err)
  );
}

/**
 * Tells the user of episodes that have just come into the Inbox: those of
 * the shows whose bell is on. If leave to notify hasn't been given, nothing
 * is shown.
 */
export async function announce(arrived: Episode[]): Promise<void> {
  if (!native || !noticesOn.value) return;
  // Not those already told of in the background (see auto_refresh.ts).
  const told = new Set(
    await registerPlugin<{ told(): Promise<{ episodes: string[] }> }>(
      "Refresh",
    ).told().then((r) => r.episodes, () => []),
  );
  const episodes = arrived.filter((e) =>
    notify.ids.value.has(e.showId) && !told.has(e.id)
  );
  if (episodes.length === 0) return;
  try {
    await LocalNotifications.schedule({
      notifications: episodes.map((e) => ({
        id: numberFor(e.id),
        title: findShow(e.showId)?.name ?? "New episode",
        body: e.title,
        channelId: CHANNEL,
        group: GROUP,
        threadIdentifier: GROUP,
        smallIcon: ICON,
        extra: { episodeId: e.id },
        // Shown now, not at a set time: no alarm, and none to be allowed.
        isExactNotification: false,
      })),
    });
  } catch (err) {
    console.warn("New episodes not announced", err);
  }
}

/**
 * Opens an episode in Now Playing, not playing. If something else is
 * playing it carries on, and the episode is only looked at (see `cue`).
 */
function open(episodeId: unknown): boolean {
  const e = typeof episodeId === "string" ? findEpisode(episodeId) : undefined;
  if (!e) return false;
  cue(e);
  openPlayer();
  return true;
}

/**
 * Opens the episode a notification was about. One told of in the background
 * isn't in the app until it refreshes: so it does, if the episode isn't
 * found, and then opens it.
 */
export async function openEpisodeNotice(episodeId: unknown): Promise<void> {
  if (open(episodeId)) return;
  const { refreshSubscriptions } = await import("./library.ts");
  await refreshSubscriptions({ quiet: true });
  open(episodeId);
}

/**
 * Starts listening for taps on the notifications. `ready` resolves once the
 * app's episodes are loaded: a tap may be what starts the app.
 */
export function startEpisodeNotices(ready: Promise<unknown>): void {
  if (!native) return;
  void store.get<boolean>(KEY).then((on) => {
    if (on === false) noticesOn.value = false;
  });
  // Android's; iOS has no channels, and says so.
  if (Capacitor.getPlatform() === "android") {
    LocalNotifications.createChannel({
      id: CHANNEL,
      name: "New episodes",
      description: "Episodes that have come into your Inbox",
      importance: 3,
      visibility: 1,
    }).catch((err) => console.warn("Notification channel:", err));
  }
  void LocalNotifications.addListener(
    "localNotificationActionPerformed",
    ({ notification }) => {
      void ready.then(() => openEpisodeNotice(notification.extra?.episodeId));
    },
  );
}
