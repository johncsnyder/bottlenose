/** Episode model and pure helpers for the Inbox and show pages. */

/** A run of show-notes text with one style. "\n" in `text` is a line break. */
export interface NoteSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  /** A web or email address this text links to. */
  href?: string;
}

/** A block of show notes: a paragraph, a heading, or a list of items. */
export type NoteBlock =
  | { type: "p" | "heading"; spans: NoteSpan[] }
  | { type: "ul" | "ol"; items: NoteSpan[][] };

export interface Episode {
  id: string;
  showId: string;
  title: string;
  /** Short summary (plain text). */
  blurb?: string;
  /**
   * The full show notes, with their formatting. (A string is plain text from
   * an older save, with blank lines between paragraphs; see `notesFromText`.)
   */
  notes?: NoteBlock[] | string;
  /** Season and episode number, when the feed gives them. */
  season?: number;
  number?: number;
  /** Duration in minutes. */
  minutes: number;
  /** Duration in seconds, as exactly as the feed gives it (if it does). */
  seconds?: number;
  sizeMB: number;
  publishedAt: Date;
  /** Fraction played, 0..1; 1 means played. */
  progress: number;
  /** Audio file, for episodes from a real feed. */
  audioUrl?: string;
  /** The episode's web page, when the feed gives one. */
  link?: string;
  /**
   * Its transcript, when the feed gives one the app can read: the address
   * of a JSON transcript (see transcript.ts).
   */
  transcriptUrl?: string;
}

export const isPlayed = (e: Episode) => e.progress >= 1;
export const isStarted = (e: Episode) => e.progress > 0 && e.progress < 1;

export type Filter =
  | "all"
  | "new"
  | "unplayed"
  | "downloaded"
  | "favorites"
  | "archived";

/** The Inbox's filters. One with an `icon` is shown as that, not its name. */
export const FILTERS: { id: Filter; label: string; icon?: string }[] = [
  { id: "all", label: "All" },
  { id: "new", label: "New" },
  { id: "unplayed", label: "Unplayed" },
  { id: "downloaded", label: "Offline" },
  { id: "favorites", label: "Favorites", icon: "star" },
  { id: "archived", label: "Archived" },
];

/** "15 min", "1h 3m". */
export function formatMinutes(m: number): string {
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
}

/** "Played", the full duration if unstarted, or time left ("9 min left"). */
export function timeLabel(e: Episode): string {
  if (isPlayed(e)) return "Played";
  if (e.progress <= 0) return formatMinutes(e.minutes);
  return `${formatMinutes(Math.round(e.minutes * (1 - e.progress)))} left`;
}

/**
 * Whether an episode belongs under an Inbox filter. Archived episodes are
 * only listed under "archived"; every other filter leaves them out.
 */
export function matchesFilter(
  e: Episode,
  filter: Filter,
  { downloaded, archived, favorites, fresh }: {
    /** Ids of the episodes that are downloaded, archived, and so on. */
    downloaded?: ReadonlySet<string>;
    archived?: ReadonlySet<string>;
    favorites?: ReadonlySet<string>;
    /** Those that are new. */
    fresh?: ReadonlySet<string>;
  } = {},
): boolean {
  if (archived?.has(e.id)) return filter === "archived";
  switch (filter) {
    case "new":
      return !!fresh?.has(e.id);
    case "unplayed":
      return e.progress === 0;
    case "downloaded":
      return !!downloaded?.has(e.id);
    case "favorites":
      return !!favorites?.has(e.id);
    case "archived":
      return false;
    case "all":
      return true;
  }
}

export interface EpisodeGroup {
  label: string;
  episodes: Episode[];
}

const DAY = 24 * 60 * 60 * 1000;

/** Calendar-day difference between `date` and `now`, in local time. */
function daysBefore(date: Date, now: Date): number {
  const midnight = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((midnight(now) - midnight(date)) / DAY);
}

function groupLabel(date: Date, now: Date): string {
  const days = daysBefore(date, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return "Earlier this week";
  return "Older";
}

/** Groups newest-first episodes into Today / Yesterday / … sections, in order. */
export function groupByRecency(
  episodes: Episode[],
  now = new Date(),
): EpisodeGroup[] {
  const groups: EpisodeGroup[] = [];
  const sorted = [...episodes].sort((a, b) =>
    b.publishedAt.getTime() - a.publishedAt.getTime()
  );
  for (const e of sorted) {
    const label = groupLabel(e.publishedAt, now);
    const last = groups.at(-1);
    if (last?.label === label) last.episodes.push(e);
    else groups.push({ label, episodes: [e] });
  }
  return groups;
}

export function pluralize(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Playback clock: "4:05", "1:02:09". */
export function formatClock(seconds: number): string {
  const t = Math.max(0, Math.round(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Playback speed label: "1.0×", "1.25×". */
export function formatSpeed(speed: number): string {
  return `${Number.isInteger(speed) ? speed.toFixed(1) : speed}×`;
}

/** Publish date, with the year only if it isn't this year: "Nov 23", "Mar 4, 2024". */
export function formatPublished(date: Date, now = new Date()): string {
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

/** Subscribing brings in the episodes released this recently. */
export const SUBSCRIBE_DAYS = 3;

/**
 * The episodes a new subscription puts in the Inbox: those released in the
 * `SUBSCRIBE_DAYS` days before `now` (the moment of subscribing).
 */
export function releasedRecently(list: Episode[], now = Date.now()): Episode[] {
  const cutoff = now - SUBSCRIBE_DAYS * DAY;
  return list.filter((e) => e.publishedAt.getTime() >= cutoff);
}

/**
 * The episodes a refresh adds to the Inbox: those in the feed now (`fresh`)
 * that weren't in the copy of it kept on the device (`kept`).
 */
export function notYetKept(kept: Episode[], fresh: Episode[]): Episode[] {
  const have = new Set(kept.map((e) => e.id));
  return fresh.filter((e) => !have.has(e.id));
}

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>()]+[^\s<>().,;:!?'"]/g;

/** Splits text into spans, turning the web addresses in it into links. */
export function linkify(text: string, style: Omit<NoteSpan, "text"> = {}) {
  const spans: NoteSpan[] = [];
  let last = 0;
  for (const m of text.matchAll(URL_PATTERN)) {
    if (m.index > last) {
      spans.push({ ...style, text: text.slice(last, m.index) });
    }
    const url = m[0];
    spans.push({
      ...style,
      text: url,
      href: url.startsWith("www.") ? `https://${url}` : url,
    });
    last = m.index + url.length;
  }
  if (last < text.length) spans.push({ ...style, text: text.slice(last) });
  return spans;
}

/**
 * Show notes from plain text: blank lines separate paragraphs, lines that
 * start with a bullet ("•", "-", "*") become a list, and web addresses
 * become links.
 */
export function notesFromText(text: string): NoteBlock[] {
  const bullet = /^\s*[•\-*]\s+/;
  const blocks: NoteBlock[] = [];
  for (const para of text.split(/\n\s*\n/)) {
    let lines: string[] = [];
    let items: NoteSpan[][] = [];
    const flushLines = () => {
      const joined = lines.join("\n").trim();
      if (joined) blocks.push({ type: "p", spans: linkify(joined) });
      lines = [];
    };
    const flushItems = () => {
      if (items.length) blocks.push({ type: "ul", items });
      items = [];
    };
    for (const line of para.split("\n")) {
      if (bullet.test(line)) {
        flushLines();
        items.push(linkify(line.replace(bullet, "").trim()));
      } else {
        flushItems();
        lines.push(line);
      }
    }
    flushLines();
    flushItems();
  }
  return blocks;
}

/** An episode's notes as blocks: its full notes, else its short summary. */
export function notesOf(e: Episode): NoteBlock[] {
  const notes = e.notes ?? e.blurb;
  return typeof notes === "string" ? notesFromText(notes) : notes ?? [];
}

/** Publish date with its year: "Nov 20, 2026". */
export function formatFullDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** "Season 3 · Episode 7", or whichever part the feed gave. */
export function episodeNumberLabel(e: Episode): string | undefined {
  const parts = [
    e.season ? `Season ${e.season}` : undefined,
    e.number ? `Episode ${e.number}` : undefined,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

/**
 * The play button's word for an episode: "Play", "Resume" once started, or
 * "Play again" once finished.
 */
export function playLabel(e: Episode): string {
  return isPlayed(e) ? "Play again" : isStarted(e) ? "Resume" : "Play";
}

/** Short publish date: "Nov 23". */
export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
