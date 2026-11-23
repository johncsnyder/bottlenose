import "beercss/dist/cdn/beer.min.js"; // Beer CSS behaviors (dialogs, menus, light/dark mode)
import { render } from "preact";
import { App } from "./app.tsx";
import { loadPlayer } from "./player.ts";
import * as store from "./store.ts";

const root = document.getElementById("app");
if (!root) throw new Error("#app not found");
render(<App />, root);
void loadPlayer();

void store.requestPersistence();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) =>
    console.warn("Service worker registration failed:", err)
  );
}
