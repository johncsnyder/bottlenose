/**
 * The backup file: everything the app knows that can't be fetched again.
 * The shows subscribed to, and for their episodes whether each is in the
 * Inbox (and when it was put there), archived or a favorite, how far it has been played, and its
 * place in the queue or the player; and the settings. Not the episodes
 * themselves (their feeds have those), nor downloads.
 *
 *   <bottlenose-backup schema="1" app="0.1.5" created="2026-12-01T10:00:00.000Z">
 *     <settings theme="dark" speed="1.5" />
 *     <show id="itunes:1200361736" name="The Daily" feedUrl="https://…">
 *       <episode id="…" title="…" inbox="true" added="2026-12-01T09:00:00.000Z" />
 *       <episode id="…" title="…" queue="1" />
 *       <episode id="…" title="…" player="true" progress="0.1" />
 *     </show>
 *   </bottlenose-backup>
 *
 * Everything is in attributes, and one left out has its default (false, or
 * not played). An episode's `id` is the feed's own for it (its guid). `queue`
 * is an episode's place in the queue, counting from 1 for the next to play;
 * `player` marks the one episode that is in the player.
 *
 * `schema` is the version of this layout, raised when a change to it would
 * be misread by a reader that doesn't know of it; `app` is the version of
 * the app that wrote the file, for the record. A reader skips attributes and
 * elements it doesn't know, so adding to the layout needs no new version.
 * When the layout does change, `parseBackup` is the place to bring an older
 * file up to date (see `SCHEMA`).
 */
import { attributes, tags } from "./xml.ts";

/**
 * The layout written, and the newest one read. To change the layout: raise
 * this, and in `parseBackup` turn what a file of each older schema says into
 * a `Backup` as it is now.
 */
export const SCHEMA = 1;

const ROOT = "bottlenose-backup";

export interface BackupEpisode {
  /** The feed's id for the episode (its guid). */
  id: string;
  /** For someone reading the file; not used when restoring. */
  title?: string;
  inbox?: boolean;
  /** When it was last put in the Inbox, while that makes it new. */
  added?: Date;
  archived?: boolean;
  favorite?: boolean;
  /** Fraction played, 0..1. */
  progress?: number;
  /** Its place in the queue, from 1 for the next to play. */
  queue?: number;
  /** It is the episode in the player. */
  player?: boolean;
}

export interface BackupShow {
  id: string;
  name: string;
  feedUrl: string;
  category?: string;
  author?: string;
  artworkUrl?: string;
  artworkUrlSmall?: string;
  /** New-episode notifications are wanted. */
  notify?: boolean;
  /** Its episodes that have something to remember. */
  episodes: BackupEpisode[];
}

export interface Backup {
  /** The layout the file was written in. */
  schema: number;
  /** The version of the app that wrote it. */
  app: string;
  created: Date;
  settings: { theme?: string; speed?: number };
  shows: BackupShow[];
}

/** Why a file can't be restored, in words for the user. */
export class BackupError extends Error {}

const flag = (on: boolean | undefined) => (on ? "true" : undefined);

/** The backup as a file. */
export function toBackupXml(backup: Backup): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${ROOT}${
      attributes({
        schema: backup.schema,
        app: backup.app,
        created: backup.created.toISOString(),
      })
    }>`,
    `  <settings${attributes(backup.settings)} />`,
  ];
  for (const show of backup.shows) {
    const { episodes, notify, ...about } = show;
    const open = `  <show${attributes({ ...about, notify: flag(notify) })}`;
    if (episodes.length === 0) {
      lines.push(`${open} />`);
      continue;
    }
    lines.push(`${open}>`);
    for (const e of episodes) {
      lines.push(`    <episode${
        attributes({
          id: e.id,
          title: e.title,
          inbox: flag(e.inbox),
          added: e.added?.toISOString(),
          archived: flag(e.archived),
          favorite: flag(e.favorite),
          progress: e.progress || undefined,
          queue: e.queue || undefined,
          player: flag(e.player),
        })
      } />`);
    }
    lines.push("  </show>");
  }
  lines.push(`</${ROOT}>`, "");
  return lines.join("\n");
}

/**
 * Reads a backup file. Throws a `BackupError` if it isn't one, or was
 * written in a layout newer than this version of the app knows.
 */
export function parseBackup(text: string): Backup {
  let backup: Backup | undefined;
  let show: BackupShow | undefined;
  for (const { name, attrs, kind } of tags(text)) {
    const get = (key: string) => attrs.get(key)?.trim() || undefined;
    const on = (key: string) => get(key) === "true";
    if (!backup) {
      if (name !== ROOT || kind === "close") break;
      const schema = Number(get("schema"));
      if (!Number.isInteger(schema) || schema < 1) break;
      if (schema > SCHEMA) {
        throw new BackupError(
          "This backup was made by a newer version of Bottlenose. Update the app to restore it.",
        );
      }
      // An older schema's file would be brought up to date from here on.
      const created = new Date(get("created") ?? "");
      backup = {
        schema,
        app: get("app") ?? "",
        created: isNaN(created.getTime()) ? new Date(0) : created,
        settings: {},
        shows: [],
      };
    } else if (kind === "close") {
      if (name === "show") show = undefined;
    } else if (name === "settings") {
      const speed = Number(get("speed"));
      backup.settings = {
        theme: get("theme"),
        speed: speed > 0 ? speed : undefined,
      };
    } else if (name === "show") {
      show = undefined;
      const [id, feedUrl] = [get("id"), get("feedUrl")];
      if (!id || !feedUrl) continue;
      const added: BackupShow = {
        id,
        name: get("name") ?? feedUrl,
        feedUrl,
        category: get("category"),
        author: get("author"),
        artworkUrl: get("artworkUrl"),
        artworkUrlSmall: get("artworkUrlSmall"),
        notify: on("notify"),
        episodes: [],
      };
      backup.shows.push(added);
      if (kind === "open") show = added;
    } else if (name === "episode" && show) {
      const id = get("id");
      if (!id) continue;
      const progress = Number(get("progress"));
      const queue = Number(get("queue"));
      const added = new Date(get("added") ?? "");
      show.episodes.push({
        id,
        title: get("title"),
        inbox: on("inbox"),
        added: isNaN(added.getTime()) ? undefined : added,
        archived: on("archived"),
        favorite: on("favorite"),
        progress: progress > 0 ? Math.min(1, progress) : 0,
        queue: queue > 0 ? queue : undefined,
        player: on("player"),
      });
    }
  }
  if (!backup) throw new BackupError("That isn’t a Bottlenose backup.");
  return backup;
}
