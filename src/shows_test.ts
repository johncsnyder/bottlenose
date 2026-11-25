import { assert, assertEquals } from "@std/assert";
import { type Episode, SAMPLE_CATALOG, SAMPLE_EPISODES } from "./episodes.ts";
import {
  episodesOfShow,
  inboxWithin,
  savedShows,
  setCatalog,
  showOf,
  subscriptions,
} from "./state.ts";
import {
  CATEGORIES,
  FEATURED,
  getShow,
  inCategory,
  matchesQuery,
  SAMPLE_SUBSCRIPTIONS,
  type Show,
} from "./shows.ts";

Deno.test("every sample episode and subscription has a show", () => {
  for (const e of [...SAMPLE_EPISODES, ...SAMPLE_CATALOG]) {
    assert(showOf(e), e.id);
  }
  for (const id of SAMPLE_SUBSCRIPTIONS) assert(getShow(id), id);
});

Deno.test("every featured show is in a filterable category", () => {
  for (const s of FEATURED) assert(CATEGORIES.includes(s.category), s.name);
});

Deno.test("matchesQuery matches name or category, case-insensitively", () => {
  const show = getShow("pocket-science")!;
  assert(matchesQuery(show, ""));
  assert(matchesQuery(show, "  POCKET "));
  assert(matchesQuery(show, "scien"));
  assert(!matchesQuery(show, "comedy"));
});

Deno.test("inCategory", () => {
  const comedy = FEATURED.filter((s) => inCategory(s, "Comedy"));
  assertEquals(comedy.map((s) => s.name), [
    "Wild Hours",
    "Second Act",
    "Late Laughs",
  ]);
  assertEquals(FEATURED.filter((s) => inCategory(s, "All")).length, 12);
});

Deno.test("episodesOfShow merges Inbox and catalog episodes without duplicates", () => {
  const eps = episodesOfShow("deep-water");
  assertEquals(eps.length, 8);
  assertEquals(new Set(eps.map((e) => e.id)).size, 8);
  assertEquals(episodesOfShow("tidepool"), []);
});

Deno.test("the Inbox lists subscribed feeds' episodes within the window", () => {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const ep = (id: string, daysOld: number, progress = 0): Episode => ({
    id,
    showId: "itunes:1",
    title: id,
    minutes: 30,
    sizeMB: 0,
    publishedAt: new Date(now - daysOld * day),
    progress,
    audioUrl: "https://example.com/a.mp3",
  });
  const show = { ...getShow("tidepool")!, id: "itunes:1", feedUrl: "x" };
  saveShowForTest(show, [ep("new", 3), ep("old", 20), ep("started", 90, 0.5)]);

  const ids = (days: number) =>
    inboxWithin(days, now).filter((e) => e.showId === "itunes:1").map((e) =>
      e.id
    );
  assertEquals(ids(14), ["new", "started"]);
  assertEquals(ids(28), ["new", "old", "started"]);
  // Not subscribed: nothing from that show.
  subscriptions.ids.value = new Set();
  assertEquals(ids(28), []);
});

function saveShowForTest(show: Show, list: Episode[]): void {
  savedShows.value = new Map([[show.id, show]]);
  subscriptions.ids.value = new Set([show.id]);
  setCatalog(show.id, list);
}
