/**
 * Show (podcast) model and sample catalog. Mirrors the "Bottlenose" Claude
 * Design artifact (Shows and Explore boards) until real feeds and a podcast
 * directory are wired up.
 */

export interface Show {
  id: string;
  name: string;
  category: string;
  /** How often new episodes come out ("Weekly"). */
  cadence?: string;
  /** One-line pitch, for lists. */
  blurb?: string;
  /** Full description, for the show page (falls back to `blurb`). */
  description?: string;
  /** Host or publisher. */
  author?: string;
  /** RSS feed, for shows found in the podcast directory. */
  feedUrl?: string;
  /** Cover image, full size (600px); `art` is shown while it loads or if it fails. */
  artworkUrl?: string;
  /** The cover at thumbnail size (100px), for lists. */
  artworkUrlSmall?: string;
  /**
   * Copies of the cover kept on the device (subscribed shows), as URLs that
   * work offline. Filled in when a show is read (see artwork_cache.ts);
   * never saved.
   */
  artworkLocal?: { small?: string; large?: string };
  /** Placeholder artwork: monogram on a solid color. */
  art: { bg: string; fg: string; mono: string };
}

const show = (
  id: string,
  name: string,
  category: string,
  [bg, fg, mono]: [string, string, string],
  extra: Pick<Show, "cadence" | "blurb" | "description" | "author"> = {},
): Show => ({ id, name, category, art: { bg, fg, mono }, ...extra });

/** Shows the user subscribes to on first launch. */
const LIBRARY: Show[] = [
  show("morning-signal", "Morning Signal", "News", [
    "#1E4E6B",
    "#CFEFFF",
    "MS",
  ], {
    cadence: "New episodes weekdays",
    description:
      "The stories shaping the day, explained in under twenty minutes every weekday morning.",
  }),
  show("brief-hour", "The Brief Hour", "News", ["#2B3A67", "#C9D4FF", "BH"], {
    cadence: "New episodes Mondays",
    description:
      "One big story each week, told in depth with the reporters who covered it.",
  }),
  show("night-shift", "Night Shift Stories", "Fiction", [
    "#6B3A2B",
    "#FFD9C2",
    "NS",
  ], {
    cadence: "New episodes Thursdays",
    description:
      "Original audio fiction for late nights: quiet mysteries, strange towns and the people who keep them running after dark.",
  }),
  show("pocket-science", "Pocket Science", "Science", [
    "#2F5D3A",
    "#CFF5D6",
    "PS",
  ], {
    cadence: "New episodes Tuesdays",
    description:
      "Short, surprising science for curious people. Each episode answers one everyday question in about fifteen minutes.",
  }),
  show("under-surface", "Under the Surface", "Society", [
    "#145E68",
    "#C8F4F7",
    "US",
  ], {
    cadence: "New episodes Wednesdays",
    description:
      "Conversations about the hidden forces behind how we live, work and treat each other.",
  }),
  show("odd-jobs", "Odd Jobs Weekly", "Society", ["#7A2E3B", "#FFD0D8", "OJ"], {
    cadence: "New episodes Fridays",
    description:
      "Every week, someone with an unusual job explains what they actually do all day.",
  }),
  show("long-talk", "Long Talk", "Interviews", ["#5A4A1E", "#FFEBB0", "LT"], {
    cadence: "New episodes Sundays",
    description:
      "Unhurried, two-hour conversations with writers, scientists and artists about the ideas they can't stop thinking about.",
  }),
  show("deep-water", "Deep Water Radio", "Science", [
    "#1E3550",
    "#BFE0FF",
    "DW",
  ], {
    cadence: "New episodes Fridays",
    author: "Hosted by Maya Okafor",
    description:
      "Deep Water Radio explores the science of the ocean, from coral reefs and kelp forests to the deepest trenches on Earth. Each week, host Maya Okafor talks with the researchers, divers and engineers who study what lives below the surface, and explains what their work tells us about the health of the planet.",
  }),
  show("tidepool", "Tidepool", "Kids & family", ["#245048", "#CDF3EA", "TP"], {
    cadence: "New episodes Saturdays",
    description:
      "Bedtime-length stories and questions about animals, the sea and the natural world, for kids and the grown-ups listening with them.",
  }),
];

/** "Featured" shows, in display order. */
export const FEATURED: Show[] = [
  show("wild-hours", "Wild Hours", "Comedy", ["#6A2E5C", "#FFD3F2", "WH"], {
    cadence: "Weekly",
    blurb:
      "Three friends, one microphone and the strangest stories from their week.",
  }),
  show("field-notes", "Field Notes", "Science", ["#2C5A4A", "#C9F7E4", "FN"], {
    cadence: "Weekly",
    blurb:
      "Scientists take you along on the expeditions behind their biggest discoveries.",
  }),
  show("paper-trail", "Paper Trail", "True crime", [
    "#4A2A2A",
    "#FFCFC4",
    "PT",
  ], {
    cadence: "Twice a week",
    blurb:
      "Following the documents behind famous fraud cases, one receipt at a time.",
  }),
  show("daybreak", "Daybreak Report", "News", ["#2A3F6E", "#CFDCFF", "DR"], {
    cadence: "Daily",
    blurb: "The morning’s biggest story, explained in twenty minutes.",
  }),
  show("market-weather", "Market Weather", "Business", [
    "#5C4B1E",
    "#FFE9A8",
    "MW",
  ], {
    cadence: "Weekdays",
    blurb: "A quick read on what moved the markets and why it matters to you.",
  }),
  show("second-act", "Second Act", "Comedy", ["#3F2E6A", "#DCCEFF", "SA"], {
    cadence: "Weekly",
    blurb:
      "Comedians talk about the jobs they had before anyone thought they were funny.",
  }),
  show("small-planet", "Small Planet", "Science", [
    "#1E5560",
    "#C4F1F7",
    "SP",
  ], {
    cadence: "Every other week",
    blurb:
      "Big ideas about the climate, told through small places and the people in them.",
  }),
  show("cold-open", "Cold Open", "True crime", ["#33404D", "#DDE7F0", "CO"], {
    cadence: "Weekly",
    blurb: "Revisiting unsolved cases with fresh eyes and new evidence.",
  }),
  show("fine-print", "The Fine Print", "News", ["#3A3550", "#E1DCFF", "FP"], {
    cadence: "Weekly",
    blurb: "What new laws and policies actually say, minus the spin.",
  }),
  show("side-hustle", "Side Hustle Hour", "Business", [
    "#5A2F1E",
    "#FFD9C4",
    "SH",
  ], {
    cadence: "Weekly",
    blurb:
      "Founders share how small side projects turned into real businesses.",
  }),
  show("bright-matter", "Bright Matter", "Science", [
    "#2E4A2A",
    "#D7F5C9",
    "BM",
  ], {
    cadence: "Weekly",
    blurb:
      "Everyday questions about the brain, answered by people who study it.",
  }),
  show("late-laughs", "Late Laughs", "Comedy", ["#5E2440", "#FFCFE2", "LL"], {
    cadence: "Weekly",
    blurb: "Stand-up sets recorded live, plus the stories behind the jokes.",
  }),
];

export const CATEGORIES = [
  "All",
  "Comedy",
  "Science",
  "True crime",
  "News",
  "Business",
];

export const SAMPLE_SUBSCRIPTIONS = LIBRARY.map((s) => s.id);

const BY_ID = new Map([...LIBRARY, ...FEATURED].map((s) => [s.id, s]));

/** Looks up a built-in sample show. See `findShow` in state.ts for all. */
export function getShow(id: string): Show | undefined {
  return BY_ID.get(id);
}

/**
 * The 100px version of an Apple podcast cover URL (".../600x600bb.jpg"), for
 * shows saved before `artworkUrlSmall` existed.
 */
function thumbnailOf(url: string | undefined): string | undefined {
  const small = url?.replace(/\/\d+x\d+bb(\.\w+)$/, "/100x100bb$1");
  return small === url ? undefined : small;
}

/** The remote URL of a show's cover at `size`, if it has one. */
export function artworkUrlFor(
  show: Show,
  size: "small" | "large",
): string | undefined {
  if (size === "large") return show.artworkUrl ?? show.artworkUrlSmall;
  return show.artworkUrlSmall ?? thumbnailOf(show.artworkUrl) ??
    show.artworkUrl;
}

/**
 * The cover to draw at `size`: the copy on the device if there is one, else
 * the remote one. Lists use "small"; anything bigger than a row's thumbnail
 * uses "large".
 */
export function artworkFor(
  show: Show,
  size: "small" | "large",
): string | undefined {
  return show.artworkLocal?.[size] ?? artworkUrlFor(show, size);
}

/** Case-insensitive match on name or category; empty query matches all. */
export function matchesQuery(s: Show, query: string): boolean {
  const q = query.trim().toLowerCase();
  return !q || s.name.toLowerCase().includes(q) ||
    s.category.toLowerCase().includes(q);
}

export const inCategory = (s: Show, category: string) =>
  category === "All" || s.category === category;
