import { assert, assertEquals } from "@std/assert";
import type { Episode } from "./episodes.ts";
import {
  FEATURED,
  getShow,
  SAMPLE_CATALOG,
  SAMPLE_EPISODES,
  SAMPLE_SUBSCRIPTIONS,
} from "./sample_data.ts";
import {
  addedAt,
  addToInbox,
  clock,
  episodesOfShow,
  inboxIds,
  inboxWithin,
  markSeen,
  newCount,
  newIds,
  removeFromInbox,
  savedShows,
  setCatalog,
  showOf,
  showUpdatedAt,
  subscriptions,
} from "./state.ts";
import {
  artworkFor,
  CATEGORIES,
  inCategory,
  matchesQuery,
  nextShowSort,
  type Show,
  sortShows,
} from "./shows.ts";

Deno.test("every sample episode and subscription has a show", () => {
  for (const e of [...SAMPLE_EPISODES, ...SAMPLE_CATALOG]) {
    assert(getShow(e.showId), e.id);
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

Deno.test("episodesOfShow lists what's known of a show, and showOf finds it", () => {
  const show = getShow("deep-water")!;
  const list = SAMPLE_CATALOG.filter((e) => e.showId === show.id);
  assert(list.length > 0);
  saveShowForTest(show, list);
  assertEquals(episodesOfShow(show.id).map((e) => e.id), list.map((e) => e.id));
  assertEquals(showOf(list[0]).name, show.name);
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
  saveShowForTest(show, [
    ep("new", 3),
    ep("old", 20),
    ep("started", 90, 0.5),
    ep("page-only", 1),
  ]);
  // Only what was put in the Inbox is listed; the rest is on the show's page.
  inboxIds.ids.value = new Set(["new", "old", "started"]);

  const ids = (days: number) =>
    inboxWithin(days, now).filter((e) => e.showId === "itunes:1").map((e) =>
      e.id
    );
  assertEquals(ids(14), ["new", "started"]);
  assertEquals(ids(28), ["new", "old", "started"]);
  // One that is new (put in within the day) is listed however old it is.
  addedAt.value = new Map([["old", clock.value - 23 * 60 * 60 * 1000]]);
  assertEquals(ids(14), ["new", "old", "started"]);
  assertEquals(newCount.value, 1);
  // Put in more than a day ago, it is new no longer.
  addedAt.value = new Map([["old", clock.value - 25 * 60 * 60 * 1000]]);
  assertEquals(ids(14), ["new", "started"]);
  assertEquals(newCount.value, 0);
  addedAt.value = new Map();
  // Not subscribed: nothing from that show.
  subscriptions.ids.value = new Set();
  assertEquals(ids(28), []);
});

function saveShowForTest(show: Show, list: Episode[]): void {
  savedShows.value = new Map([[show.id, show]]);
  subscriptions.ids.value = new Set([show.id]);
  setCatalog(show.id, list);
}

Deno.test("artworkFor picks the thumbnail for lists and the full cover otherwise", () => {
  const base = getShow("pocket-science")!;
  const apple = "https://is1-ssl.mzstatic.com/image/thumb/x/mza_1.jpg";
  const show = {
    ...base,
    artworkUrl: `${apple}/600x600bb.jpg`,
    artworkUrlSmall: `${apple}/100x100bb.jpg`,
  };
  assertEquals(artworkFor(show, "small"), `${apple}/100x100bb.jpg`);
  assertEquals(artworkFor(show, "large"), `${apple}/600x600bb.jpg`);

  // Saved before thumbnails were recorded: derived from Apple's URL.
  const old = { ...show, artworkUrlSmall: undefined };
  assertEquals(artworkFor(old, "small"), `${apple}/100x100bb.jpg`);
  // Any other host: the one image serves both sizes.
  const other = { ...base, artworkUrl: "https://example.com/cover.png" };
  assertEquals(artworkFor(other, "small"), "https://example.com/cover.png");
  assertEquals(artworkFor(base, "small"), undefined);

  // A copy on the device wins, per size.
  const local = { ...show, artworkLocal: { small: "blob:s" } };
  assertEquals(artworkFor(local, "small"), "blob:s");
  assertEquals(artworkFor(local, "large"), `${apple}/600x600bb.jpg`);
});

Deno.test("sortShows orders by name or by the newest episode", () => {
  const base = getShow("pocket-science")!;
  const named = (id: string, name: string): Show => ({ ...base, id, name });
  const shows = [
    named("d", "the daily"),
    named("a", "An Arm and a Leg"),
    named("s", "Serial"),
    named("n", "99% Invisible"),
    named("r", "Radiolab"),
  ];
  const ids = (list: Show[]) => list.map((s) => s.id).join("");
  // Filed without "The" or "An", whatever the case; numbers first.
  assertEquals(ids(sortShows(shows, "az", () => 0)), "nadrs");
  assertEquals(ids(sortShows(shows, "za", () => 0)), "srdan");
  // The newest episode first; those with none known stay as they came, last.
  const at: Record<string, number> = { s: 30, r: 10, a: 20 };
  assertEquals(ids(sortShows(shows, "updated", (s) => at[s.id] ?? 0)), "sardn");
  assertEquals(ids(shows), "dasnr");
  // Stepped through, round to the first again.
  assertEquals(
    [nextShowSort("updated"), nextShowSort("az"), nextShowSort("za")],
    ["az", "za", "updated"],
  );
});

Deno.test("showUpdatedAt is each show's newest episode", () => {
  const show = getShow("pocket-science")!;
  const all = [...SAMPLE_EPISODES, ...SAMPLE_CATALOG]
    .filter((e) => e.showId === show.id);
  assert(all.length > 0);
  saveShowForTest(show, all);
  assertEquals(
    showUpdatedAt.value.get(show.id),
    Math.max(...all.map((e) => e.publishedAt.getTime())),
  );
});

// There is no IndexedDB here: what the state would save is let go, not
// taken for a failure of the test that changed it.
addEventListener("unhandledrejection", (ev) => {
  if (String(ev.reason).includes("indexedDB")) ev.preventDefault();
});

Deno.test("an episode is new for a day from being put in the Inbox", () => {
  const day = 24 * 60 * 60 * 1000;
  const ep = (id: string, progress = 0): Episode => ({
    ...SAMPLE_EPISODES[0],
    id,
    progress,
  });
  const [was, time] = [addedAt.value, clock.value];
  addedAt.value = new Map();
  const at = time - 2 * 60 * 60 * 1000;
  addToInbox([ep("x|fresh"), ep("x|started", 0.3)], at);
  // Not one already started.
  assertEquals([...newIds.value], ["x|fresh"]);
  // Put in again later, it keeps when it first was.
  addToInbox([ep("x|fresh")], time);
  assertEquals(addedAt.value.get("x|fresh"), at);
  // The day runs out.
  clock.value = at + day - 1;
  assertEquals(newIds.value.has("x|fresh"), true);
  clock.value = at + day + 1;
  assertEquals(newIds.value.has("x|fresh"), false);
  // Played (or archived) within the day, it is new no longer.
  clock.value = time;
  assertEquals(newIds.value.has("x|fresh"), true);
  markSeen("x|fresh");
  assertEquals(newIds.value.has("x|fresh"), false);
  // Taken out and put in again, it is new again.
  removeFromInbox([ep("x|fresh"), ep("x|started")]);
  addToInbox([ep("x|fresh")], time);
  assertEquals(newIds.value.has("x|fresh"), true);
  removeFromInbox([ep("x|fresh")]);
  assertEquals(addedAt.value.size, 0);
  [addedAt.value, clock.value] = [was, time];
});
