/**
 * Hands something to the system's share sheet: the Android app's own, the
 * browser's where it has one, and otherwise the clipboard.
 */
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import type { Episode } from "./episodes.ts";
import type { Show } from "./shows.ts";

/** Shares an episode: its title and show, with its web page (or audio file). */
export function shareEpisode(e: Episode, show: Show): Promise<void> {
  return share({
    title: e.title,
    text: `${e.title} · ${show.name}`,
    url: e.link ?? e.audioUrl,
    dialogTitle: "Share episode",
  });
}

/** Shares a show: its name, with its feed (the one address it's sure to have). */
export function shareShow(show: Show): Promise<void> {
  return share({
    title: show.name,
    text: show.author ? `${show.name} · ${show.author}` : show.name,
    url: show.feedUrl,
    dialogTitle: "Share show",
  });
}

async function share(
  { title, text, url, dialogTitle }: {
    title: string;
    text: string;
    url?: string;
    dialogTitle: string;
  },
): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Share.share({ title, text, url, dialogTitle });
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
