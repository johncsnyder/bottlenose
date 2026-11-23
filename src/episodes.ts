/**
 * Episode model, sample data, and pure helpers for the Inbox.
 * The sample feed mirrors the "Bottlenose" Claude Design artifact until real
 * podcast feeds are wired up.
 */

export interface Episode {
  id: string;
  show: string;
  title: string;
  /** Duration in minutes. */
  minutes: number;
  sizeMB: number;
  publishedAt: Date;
  /** Fraction played, 0..1. */
  progress: number;
  /** Placeholder artwork: monogram on a solid color. */
  art: { bg: string; fg: string; mono: string };
}

export type Filter = "all" | "unplayed" | "downloaded" | "short";

export const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "unplayed", label: "Unplayed" },
  { id: "downloaded", label: "Downloaded" },
  { id: "short", label: "Under 20 min" },
];

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number, now = Date.now()) => new Date(now - n * DAY);

export const SAMPLE_EPISODES: Episode[] = [
  {
    id: "e1",
    show: "The Brief Hour",
    title: "Market meltdowns, revisited: five crashes and what they taught us",
    minutes: 59,
    sizeMB: 72,
    publishedAt: daysAgo(0),
    progress: 0,
    art: { bg: "#2B3A67", fg: "#C9D4FF", mono: "BH" },
  },
  {
    id: "e2",
    show: "Night Shift Stories",
    title: "Season 2 trailer: The Lighthouse Keeper",
    minutes: 11,
    sizeMB: 10,
    publishedAt: daysAgo(0),
    progress: 0,
    art: { bg: "#6B3A2B", fg: "#FFD9C2", mono: "NS" },
  },
  {
    id: "e3",
    show: "Pocket Science",
    title: "Your favorite apple is a clone – and other orchard facts",
    minutes: 15,
    sizeMB: 14,
    publishedAt: daysAgo(0),
    progress: 0.4,
    art: { bg: "#2F5D3A", fg: "#CFF5D6", mono: "PS" },
  },
  {
    id: "e4",
    show: "Under the Surface",
    title: "The empathy test",
    minutes: 63,
    sizeMB: 62,
    publishedAt: daysAgo(1),
    progress: 0,
    art: { bg: "#145E68", fg: "#C8F4F7", mono: "US" },
  },
  {
    id: "e5",
    show: "Odd Jobs Weekly",
    title: "Sign language interpreters: the coolest job?",
    minutes: 46,
    sizeMB: 44,
    publishedAt: daysAgo(3),
    progress: 0,
    art: { bg: "#7A2E3B", fg: "#FFD0D8", mono: "OJ" },
  },
  {
    id: "e6",
    show: "Long Talk",
    title: "Why succeeding at a lie is the worst trap",
    minutes: 36,
    sizeMB: 34,
    publishedAt: daysAgo(4),
    progress: 0.7,
    art: { bg: "#5A4A1E", fg: "#FFEBB0", mono: "LT" },
  },
  {
    id: "e7",
    show: "Deep Water Radio",
    title: "Mapping the last unknown ocean floor",
    minutes: 52,
    sizeMB: 49,
    publishedAt: daysAgo(5),
    progress: 0,
    art: { bg: "#1E3550", fg: "#BFE0FF", mono: "DW" },
  },
];

/** Sample episodes downloaded on first launch, as in the design. */
export const SAMPLE_DOWNLOADED = ["e3", "e6"];

/** "15 min", "1h 3m". */
export function formatMinutes(m: number): string {
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
}

/** Full duration if unstarted, otherwise time remaining ("9 min left"). */
export function timeLabel(e: Episode): string {
  if (e.progress <= 0) return formatMinutes(e.minutes);
  return `${formatMinutes(Math.round(e.minutes * (1 - e.progress)))} left`;
}

export function matchesFilter(
  e: Episode,
  filter: Filter,
  downloaded: ReadonlySet<string>,
): boolean {
  switch (filter) {
    case "unplayed":
      return e.progress === 0;
    case "downloaded":
      return downloaded.has(e.id);
    case "short":
      return e.minutes <= 20;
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

/** Short publish date: "Nov 23". */
export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
