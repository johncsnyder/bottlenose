import { assert, assertEquals } from "@std/assert";
import { SAMPLE_CATALOG, SAMPLE_EPISODES } from "./episodes.ts";
import { episodesOfShow, showOf } from "./state.ts";
import {
  CATEGORIES,
  FEATURED,
  getShow,
  inCategory,
  matchesQuery,
  SAMPLE_SUBSCRIPTIONS,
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
