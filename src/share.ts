/**
 * Hands something to the system's share sheet: the Android app's own, the
 * browser's where it has one, and otherwise the clipboard.
 */
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import type { Episode } from "./episodes.ts";
import type { Show } from "./shows.ts";

/** Shares an episode: its title and show, with its web page (or audio file). */
export async function shareEpisode(e: Episode, show: Show): Promise<void> {
  const title = e.title;
  const text = `${e.title} · ${show.name}`;
  const url = e.link ?? e.audioUrl;
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, url, dialogTitle: "Share episode" });
    } else if (navigator.share) {
      await navigator.share({ title, text, url });
    } else {
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    }
  } catch (err) {
    // Closing the share sheet without choosing anything isn't a failure.
    if ((err as Error)?.name === "AbortError") return;
    if (/cancel/i.test((err as Error)?.message ?? "")) return;
    console.warn("Share failed", err);
  }
}
