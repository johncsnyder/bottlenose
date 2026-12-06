import "beercss/dist/cdn/beer.min.js"; // Beer CSS behaviors (dialogs, menus, light/dark mode)
import { Capacitor } from "@capacitor/core";
import { render } from "preact";
import { startAdMarks } from "./ad_marks.ts";
import { App } from "./app.tsx";
import { loadArchiveSettings } from "./archive.ts";
import { startAutoDownload } from "./auto_download.ts";
import { startAutoRefresh } from "./auto_refresh.ts";
import { startDebugLog } from "./debug_log.ts";
import { startEpisodeNotices } from "./episode_notices.ts";
import { startMediaSession } from "./media_session.ts";
import { loadRefreshedAt } from "./library.ts";
import { startLinks } from "./open_link.ts";
import { loadPlayer } from "./player.ts";
import { prepareExplore } from "./shows_tab.tsx";
import { startClock } from "./state.ts";
import * as store from "./store.ts";
import { startTheme } from "./theme.ts";

// First, so that whatever goes wrong while starting is in it.
startDebugLog();
const root = document.getElementById("app");
if (!root) throw new Error("#app not found");
startTheme();
startClock();
const loaded = loadPlayer();
// Nothing is drawn until what's saved on the device has been read (covers
// and the Shows tab's Explore row included): a screen drawn sooner says
// there's nothing in it ("No episodes yet"), then fills. If reading fails
// the app still opens, with nothing in it.
const draw = () => render(<App />, root);
Promise.all([loaded, prepareExplore()]).then(draw, draw);
startEpisodeNotices(loaded);
void startAutoDownload(loaded);
void startAutoRefresh(Promise.all([loaded, loadRefreshedAt()]));
startMediaSession();
startLinks(loaded);
void startAdMarks();
void loadArchiveSettings();

void store.requestPersistence();

// The Android app ships its files inside the APK, so it needs no offline
// cache of them.
if ("serviceWorker" in navigator && !Capacitor.isNativePlatform()) {
  navigator.serviceWorker.register("sw.js").catch((err) =>
    console.warn("Service worker registration failed:", err)
  );
}
