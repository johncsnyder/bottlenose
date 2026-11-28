/**
 * Made-up shows and episodes, for Storybook, tests and trying the app
 * without real feeds. They mirror the "Bottlenose" Claude Design artifact.
 *
 * The app itself never imports this file: a development build made with
 * BOTTLENOSE_SAMPLES set adds them at startup (see main_samples.tsx).
 */
import type { Episode } from "./episodes.ts";
import type { Show } from "./shows.ts";
import type { Samples } from "./state.ts";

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

export const SAMPLE_SUBSCRIPTIONS = LIBRARY.map((s) => s.id);

const BY_ID = new Map([...LIBRARY, ...FEATURED].map((s) => [s.id, s]));

/** Looks up a built-in sample show. See `findShow` in state.ts for all. */
export function getShow(id: string): Show | undefined {
  return BY_ID.get(id);
}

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

/** Everything above, as the app takes it (`installSamples` in state.ts). */
export const SAMPLES: Samples = {
  library: LIBRARY,
  featured: FEATURED,
  episodes: SAMPLE_EPISODES,
  catalog: SAMPLE_CATALOG,
  downloaded: SAMPLE_DOWNLOADED,
};
