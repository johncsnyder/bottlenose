import * as store from "./store.ts";

interface AppState {
  visits: number;
}

async function loadState(): Promise<AppState> {
  return (await store.get<AppState>("state")) ?? { visits: 0 };
}

function render(root: HTMLElement, state: AppState): void {
  root.innerHTML = "";
  const h1 = document.createElement("h1");
  h1.textContent = "Hello, world!";
  const p = document.createElement("p");
  p.textContent = `You've opened this app ${state.visits} time${
    state.visits === 1 ? "" : "s"
  }.`;
  root.append(h1, p);
}

async function main(): Promise<void> {
  const root = document.getElementById("app");
  if (!root) throw new Error("#app not found");

  const state = await loadState();
  state.visits += 1;
  await store.set("state", state);
  render(root, state);

  void store.requestPersistence();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch((err) =>
      console.warn("Service worker registration failed:", err)
    );
  }
}

main();
