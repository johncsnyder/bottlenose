/**
 * The app's colors: light, dark, or whichever the device is set to. The
 * choice is a class on <body> (as theme.css and Beer CSS expect), kept in
 * localStorage so the page can apply it before anything is drawn (see the
 * script in public/index.html).
 */
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { signal } from "@preact/signals";
import type { Theme } from "./ui/more_screen.tsx";

export type { Theme };

const KEY = "theme";
/** Each theme's --surface (theme.css), for the browser's own bars. */
const SURFACE = { light: "#f7faf8", dark: "#0B131B" };

function saved(): Theme {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system"; // storage is off limits (private browsing, say)
  }
}

export const theme = signal<Theme>(saved());

function apply(value: Theme): void {
  document.body.classList.toggle("light", value === "light");
  document.body.classList.toggle("dark", value === "dark");
  // The browser's bars: one color per system scheme, or the chosen theme's.
  for (const scheme of ["light", "dark"] as const) {
    document.querySelector(
      `meta[name="theme-color"][media*="${scheme}"]`,
    )?.setAttribute("content", SURFACE[value === "system" ? scheme : value]);
  }
  // The Android status bar's clock and icons, to be legible on the theme.
  if (Capacitor.isNativePlatform()) {
    const style = value === "light"
      ? SystemBarsStyle.Light
      : value === "dark"
      ? SystemBarsStyle.Dark
      : SystemBarsStyle.Default;
    SystemBars.setStyle({ style }).catch((err) =>
      console.warn("System bars:", err)
    );
  }
}

export function setTheme(value: Theme): void {
  theme.value = value;
  apply(value);
  try {
    if (value === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, value);
  } catch {
    // Not kept, then: it lasts until the app is closed.
  }
}

/** Applies the saved theme. Call once, as the app starts. */
export function startTheme(): void {
  apply(theme.value);
}
