/** Sample shows and episodes for stories. */
import type { Episode, NoteBlock } from "../episodes.ts";
import { FEATURED, getShow, SAMPLE_EPISODES } from "../sample_data.ts";
import type { Show } from "../shows.ts";
import type { NavTab } from "./bottom_nav.tsx";

export const SHOW: Show = getShow("pocket-science")!;
export const LONG_NAME_SHOW: Show = getShow("night-shift")!;
export { FEATURED };

const cover =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#f4b740"/><circle cx="5" cy="5" r="3" fill="#7a2e3b"/></svg>`;

/** A show with a cover image (inline, so stories work offline). */
export const SHOW_WITH_COVER: Show = {
  ...SHOW,
  artworkUrl: `data:image/svg+xml,${encodeURIComponent(cover)}`,
};

/** A show whose cover image fails to load, leaving the monogram. */
export const SHOW_WITH_BROKEN_COVER: Show = {
  ...SHOW,
  artworkUrl: "data:image/png;base64,broken",
};

/** The shows the sample user subscribes to. */
export const SUBSCRIBED: Show[] = [
  "morning-signal",
  "brief-hour",
  "night-shift",
  "pocket-science",
  "under-surface",
  "odd-jobs",
].map((id) => getShow(id)!);

/** The sample Inbox. */
export const EPISODES: Episode[] = SAMPLE_EPISODES;
export const showOf = (e: Episode): Show => getShow(e.showId) ?? SHOW;

/** A half-played episode of `SHOW`. */
export const EPISODE: Episode = EPISODES.find((e) => e.id === "e3")!;
/** An unplayed episode. */
export const UNPLAYED: Episode = EPISODES.find((e) => e.id === "e1")!;

/** The app's tabs, with five new episodes in the Inbox. */
export const TABS: NavTab<string>[] = [
  { id: "home", icon: "home", label: "Home" },
  { id: "queue", icon: "queue_music", label: "Queue" },
  { id: "inbox", icon: "inbox", label: "Inbox", badge: 5 },
  { id: "shows", icon: "grid_view", label: "Shows" },
  { id: "more", icon: "more_horiz", label: "More" },
];

const DAY = 24 * 60 * 60 * 1000;

const SHOW_EPISODE_COUNT = 5;

/** Show notes with every kind of formatting a feed's notes can have. */
export const NOTES: NoteBlock[] = [
  {
    type: "p",
    spans: [{
      text:
        "This week: why cutting an onion sets off a chemical alarm, what that has to do with tear gas, and the surprisingly simple ways to stop it.",
    }],
  },
  { type: "heading", spans: [{ text: "Additional reading:" }] },
  {
    type: "ul",
    items: [
      [{
        text: "What happens inside a cut onion",
        bold: true,
        href: "https://example.com/onion",
      }],
      [{
        text: "Why chilling it helps, and five other tricks that do nothing",
        bold: true,
        href: "https://example.com/chilling",
      }],
      [{ text: "The onion bred not to make you cry" }],
    ],
  },
  {
    type: "p",
    spans: [
      { text: "Food chemist " },
      { text: "Dr. Ana Reyes", bold: true },
      { text: " walks us through the reaction, " },
      { text: "one enzyme at a time", italic: true },
      { text: ". For more on today’s episode, visit " },
      { text: "example.com/pocket", href: "https://example.com/pocket" },
      { text: ".\nTranscripts are posted by the next workday." },
    ],
  },
  {
    type: "ol",
    items: [
      [{ text: "Chill the onion." }],
      [{ text: "Use a sharp knife." }],
    ],
  },
];

/** Episodes of `SHOW` for its page: new, started, played and old ones. */
export const SHOW_EPISODES: Episode[] = [
  ["Why onions make you cry", 14, 0, 1],
  ["Your favorite apple is a clone – and other orchard facts", 16, 0.45, 8],
  ["How tides know when to turn", 15, 1, 15],
  ["Can your houseplants hear you?", 13, 0, 22],
  ["The long, strange history of the banana", 18, 1, 400],
].map(([title, minutes, progress, daysAgo], i): Episode => ({
  id: `ps${i}`,
  showId: SHOW.id,
  title: title as string,
  blurb:
    "One everyday question, answered in about fifteen minutes with the help of a scientist who studies it.",
  notes: NOTES,
  season: 4,
  number: SHOW_EPISODE_COUNT - i,
  minutes: minutes as number,
  sizeMB: 12,
  publishedAt: new Date(Date.now() - (daysAgo as number) * DAY),
  progress: progress as number,
}));
