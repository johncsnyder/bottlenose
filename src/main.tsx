import "beercss/dist/cdn/beer.min.js"; // Beer CSS behaviors (dialogs, menus, light/dark mode)
import { Capacitor } from "@capacitor/core";
import { render } from "preact";
import { startAdMarks } from "./ad_marks.ts";
import { App } from "./app.tsx";
import { startAutoDownload } from "./auto_download.ts";
import { startAutoRefresh } from "./auto_refresh.ts";
import { startEpisodeNotices } from "./episode_notices.ts";
import { startMediaSession } from "./media_session.ts";
import { loadRefreshedAt } from "./library.ts";
import { loadPlayer } from "./player.ts";
import * as store from "./store.ts";
import { startTheme } from "./theme.ts";

const root = document.getElementById("app");
if (!root) throw new Error("#app not found");
startTheme();
render(<App />, root);
const loaded = loadPlayer();
startEpisodeNotices(loaded);
void startAutoDownload(loaded);
void startAutoRefresh(Promise.all([loaded, loadRefreshedAt()]));
startMediaSession();
void startAdMarks();

void store.requestPersistence();

// The Android app ships its files inside the APK, so it needs no offline
// cache of them.
if ("serviceWorker" in navigator && !Capacitor.isNativePlatform()) {
  navigator.serviceWorker.register("sw.js").catch((err) =>
    console.warn("Service worker registration failed:", err)
  );
}
