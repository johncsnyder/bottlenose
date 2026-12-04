import { useEffect, useState } from "preact/hooks";
import { artStatus, preloadArtwork, settleArtwork } from "./artwork.ts";
import {
  CHART_CATEGORIES,
  charts,
  chartStatus,
  loadChart,
  loadSavedChart,
} from "./charts.ts";
import { searchPodcasts } from "./directory.ts";
import { toggleSubscription } from "./library.ts";
import { back, pushView } from "./nav.ts";
import { openShow } from "./show_detail.tsx";
import {
  CATEGORIES,
  inCategory,
  nextShowSort,
  type Show,
  SHOW_SORTS,
  sortShows,
} from "./shows.ts";
import {
  exploreCategory,
  exploreOpen,
  featured,
  findShow,
  newByShow,
  setShowsSort,
  showsQuery,
  showsSort,
  showUpdatedAt,
  subscriptions,
} from "./state.ts";
import { ExploreScreen } from "./ui/explore_screen.tsx";
import { type SearchState, ShowsScreen } from "./ui/shows_screen.tsx";

/** Wait this long after typing stops before searching the directory. */
const SEARCH_DELAY_MS = 400;

/** Debounced podcast directory search for `query`. */
function useDirectorySearch(query: string): SearchState {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setState({ status: "idle" });
      return;
    }
    // Keep the last results on screen (faded) until the new ones arrive.
    setState((prev) => ({
      status: "loading",
      results: prev.status === "done" || prev.status === "loading"
        ? prev.results
        : undefined,
    }));
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      searchPodcasts(term, { signal: ctl.signal }).then(
        (results) => setState({ status: "done", results }),
        (err) => {
          if (!ctl.signal.aborted) {
            console.warn("Podcast search failed", err);
            setState({ status: "error" });
          }
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [query]);
  return state;
}

function openExplore(): void {
  exploreOpen.value = true;
  pushView(() => (exploreOpen.value = false));
}

/**
 * Holds each result back until its cover has loaded (or failed, or is taking
 * too long), so rows don't appear with a monogram and then change.
 */
function useSettledArtwork(search: SearchState): SearchState {
  const listing = search.status === "done" || search.status === "loading";
  const results = listing ? search.results : undefined;
  useEffect(() => {
    if (results) preloadArtwork(results);
  }, [results]);
  if (!listing || !results) return search;
  const { shows, waiting } = settleArtwork(results, artStatus.value);
  return { ...search, results: shows, waiting };
}

/** How many shows the Explore section lists; "See all" has the rest. */
const EXPLORE_ROW = 12;

/** A chart's shows that the Explore section lists. */
const exploreRow = (category: string) =>
  (charts.value.get(category) ?? []).slice(0, EXPLORE_ROW);

/**
 * The shows to explore in the chosen category: the most popular ones in
 * Apple's charts (charts.ts), or the made-up ones when sample data is in.
 * `row` asks for only those the Explore section lists, with the covers its
 * cards use; otherwise it's all of them, with the covers rows use.
 *
 * The shows are held back, as still loading, until every one's cover has
 * loaded (or failed, or is taking too long): they then appear at once and
 * whole, in place of the skeletons.
 */
function useExplore({ row }: { row: boolean }) {
  const category = exploreCategory.value;
  const samples = featured.value.length > 0;
  const chart = charts.value.get(category);
  const size = row ? "large" : "small";
  useEffect(() => {
    if (!samples) void loadChart(category);
  }, [samples, category]);
  useEffect(() => {
    if (!samples && chart) {
      preloadArtwork(row ? chart.slice(0, EXPLORE_ROW) : chart, size);
    }
  }, [samples, chart, row, size]);
  if (samples) {
    const shows = featured.value.filter((s) => inCategory(s, category));
    return {
      categories: CATEGORIES,
      category,
      shows: row ? shows.slice(0, EXPLORE_ROW) : shows,
      status: undefined,
    };
  }
  const { shows, waiting } = settleArtwork(
    row ? exploreRow(category) : chart ?? [],
    artStatus.value,
    size,
  );
  const ready = waiting.size === 0;
  return {
    categories: CHART_CATEGORIES,
    category,
    shows: ready ? shows : [],
    status: chartStatus.value.get(category) ??
      (ready ? undefined : "loading" as const),
  };
}

/**
 * Readies the Shows tab ahead of its being opened, so that it's drawn whole:
 * resolves once Explore's chart has been read from the device (the app waits
 * for that before drawing anything). Then, without waiting, the covers of
 * its first shows are loaded, and the chart is fetched if it's missing or
 * old.
 */
export async function prepareExplore(): Promise<void> {
  // The made-up shows are in from the start, and have no covers.
  if (featured.value.length > 0) return;
  const category = exploreCategory.value;
  await loadSavedChart(category);
  preloadArtwork(exploreRow(category), "large");
  void loadChart(category).then(() =>
    preloadArtwork(exploreRow(category), "large")
  );
}

/** The Shows tab, or its Explore screen when that's open. */
export function ShowsTab() {
  return exploreOpen.value ? <Explore /> : <Shows />;
}

function Shows() {
  const query = showsQuery.value;
  const search = useSettledArtwork(useDirectorySearch(query));
  const explore = useExplore({ row: true });
  const sort = showsSort.value;
  const updatedAt = showUpdatedAt.value;
  // As subscribed to, the latest first: how ties are left.
  const subscribed = sortShows(
    [...subscriptions.ids.value]
      .map(findShow)
      .filter((s): s is Show => !!s),
    sort,
    (s) => updatedAt.get(s.id) ?? 0,
  );

  return (
    <ShowsScreen
      query={query}
      search={search}
      categories={explore.categories}
      category={explore.category}
      explore={explore.shows}
      exploreStatus={explore.status}
      mine={subscribed}
      sort={SHOW_SORTS.find((s) => s.id === sort)!.label}
      onNextSort={() => setShowsSort(nextShowSort(sort))}
      newByShow={newByShow.value}
      subscribedIds={subscriptions.ids.value}
      onQuery={(q) => (showsQuery.value = q)}
      onCategory={(c) => (exploreCategory.value = c)}
      onSeeAll={openExplore}
      onOpenShow={openShow}
      onToggleSubscribe={toggleSubscription}
    />
  );
}

function Explore() {
  const explore = useExplore({ row: false });
  return (
    <ExploreScreen
      shows={explore.shows}
      status={explore.status}
      categories={explore.categories}
      category={explore.category}
      subscribedIds={subscriptions.ids.value}
      onBack={back}
      onCategory={(c) => (exploreCategory.value = c)}
      onOpenShow={openShow}
      onToggleSubscribe={toggleSubscription}
    />
  );
}
