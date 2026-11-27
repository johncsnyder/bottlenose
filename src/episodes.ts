/**
 * Episode model, sample data, and pure helpers for the Inbox and show pages.
 * The sample feed mirrors the "Bottlenose" Claude Design artifact until real
 * podcast feeds are wired up.
 */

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
  sizeMB: number;
  publishedAt: Date;
  /** Fraction played, 0..1; 1 means played. */
  progress: number;
  /** Audio file, for episodes from a real feed. */
  audioUrl?: string;
  /** The episode's web page, when the feed gives one. */
  link?: string;
}

export const isPlayed = (e: Episode) => e.progress >= 1;
export const isStarted = (e: Episode) => e.progress > 0 && e.progress < 1;

export type Filter = "all" | "unplayed" | "downloaded" | "archived";

export const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unplayed", label: "Unplayed" },
  { id: "downloaded", label: "Downloaded" },
  { id: "archived", label: "Archived" },
];

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number, now = Date.now()) => new Date(now - n * DAY);

export const SAMPLE_EPISODES: Episode[] = [
  {
    id: "e1",
    showId: "brief-hour",
    title: "Market meltdowns, revisited: five crashes and what they taught us",
    minutes: 59,
    sizeMB: 72,
    publishedAt: daysAgo(0),
    progress: 0,
  },
  {
    id: "e2",
    showId: "night-shift",
    title: "Season 2 trailer: The Lighthouse Keeper",
    minutes: 11,
    sizeMB: 10,
    publishedAt: daysAgo(0),
    progress: 0,
  },
  {
    id: "e3",
    showId: "pocket-science",
    title: "Your favorite apple is a clone – and other orchard facts",
    minutes: 15,
    sizeMB: 14,
    publishedAt: daysAgo(0),
    progress: 0.4,
  },
  {
    id: "e4",
    showId: "under-surface",
    title: "The empathy test",
    minutes: 63,
    sizeMB: 62,
    publishedAt: daysAgo(1),
    progress: 0,
  },
  {
    id: "e5",
    showId: "odd-jobs",
    title: "Sign language interpreters: the coolest job?",
    minutes: 46,
    sizeMB: 44,
    publishedAt: daysAgo(3),
    progress: 0,
  },
  {
    id: "e6",
    showId: "long-talk",
    title: "Why succeeding at a lie is the worst trap",
    minutes: 36,
    sizeMB: 34,
    publishedAt: daysAgo(4),
    progress: 0.7,
  },
  {
    id: "e7",
    showId: "deep-water",
    title: "Mapping the last unknown ocean floor",
    blurb:
      "Most of the seafloor has never been mapped in detail. Meet the team racing to change that, one sonar sweep at a time.",
    minutes: 52,
    sizeMB: 49,
    publishedAt: daysAgo(5),
    progress: 0,
  },
];

const backEpisode = (
  id: string,
  showId: string,
  days: number,
  title: string,
  minutes: number,
  progress: number,
  blurb: string,
): Episode => ({
  id,
  showId,
  title,
  blurb,
  minutes,
  sizeMB: minutes,
  publishedAt: daysAgo(days),
  progress,
});

/**
 * Older episodes that show pages list but the Inbox doesn't (Deep Water
 * Radio's back catalog, from the design's show page).
 */
export const SAMPLE_CATALOG: Episode[] = [
  backEpisode(
    "dw2",
    "deep-water",
    12,
    "How dolphins sleep with half a brain",
    41,
    0.35,
    "Dolphins rest one side of the brain at a time so they can keep swimming and breathing. Here is how it works.",
  ),
  backEpisode(
    "dw3",
    "deep-water",
    19,
    "The sound of a healthy reef",
    47,
    1,
    "Healthy reefs crackle and pop with life. Scientists are now using those sounds to help damaged reefs recover.",
  ),
  backEpisode(
    "dw4",
    "deep-water",
    26,
    "Inside a deep-sea research submarine",
    55,
    0,
    "We ride along on a twelve-hour dive to see what a day of work looks like at the bottom of the ocean.",
  ),
  backEpisode(
    "dw5",
    "deep-water",
    33,
    "Whale songs that travel across oceans",
    38,
    1,
    "Some whale calls can be heard thousands of miles away. We listen in with the people who record them.",
  ),
  backEpisode(
    "dw6",
    "deep-water",
    40,
    "What lives at the bottom of the Mariana Trench",
    49,
    1,
    "Seven miles down, in total darkness and crushing pressure, life still finds a way.",
  ),
  backEpisode(
    "dw7",
    "deep-water",
    47,
    "Kelp forests and the otters that guard them",
    44,
    1,
    "Why one small, playful animal is the key to keeping an entire underwater forest alive.",
  ),
  backEpisode(
    "dw8",
    "deep-water",
    54,
    "Season 3 trailer",
    4,
    1,
    "A preview of the reefs, trenches and researchers coming up this season.",
  ),
];

/** Sample episodes downloaded on first launch, as in the design. */
export const SAMPLE_DOWNLOADED = ["e3", "e6"];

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
  downloaded: ReadonlySet<string>,
  archived: ReadonlySet<string> = new Set(),
): boolean {
  if (archived.has(e.id)) return filter === "archived";
  switch (filter) {
    case "unplayed":
      return e.progress === 0;
    case "downloaded":
      return downloaded.has(e.id);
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

/** Unplayed and out within the last week. */
export function isNew(e: Episode, now = new Date()): boolean {
  return e.progress === 0 && daysBefore(e.publishedAt, now) < 7;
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
