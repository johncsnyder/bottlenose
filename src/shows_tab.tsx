import { useEffect, useState } from "preact/hooks";
import { searchPodcasts } from "./directory.ts";
import { toggleSubscription } from "./library.ts";
import { back, pushView } from "./nav.ts";
import { openShow } from "./show_detail.tsx";
import { CATEGORIES, FEATURED, inCategory, type Show } from "./shows.ts";
import {
  exploreCategory,
  exploreOpen,
  findShow,
  newByShow,
  showsQuery,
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

/** The Shows tab, or its Explore screen when that's open. */
export function ShowsTab() {
  return exploreOpen.value ? <Explore /> : <Shows />;
}

function Shows() {
  const query = showsQuery.value;
  const search = useDirectorySearch(query);
  const subscribed = [...subscriptions.ids.value]
    .map(findShow)
    .filter((s): s is Show => !!s);

  return (
    <ShowsScreen
      query={query}
      search={search}
      categories={CATEGORIES}
      category={exploreCategory.value}
      explore={FEATURED.filter((s) => inCategory(s, exploreCategory.value))}
      mine={subscribed}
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
  return (
    <ExploreScreen
      shows={FEATURED.filter((s) => inCategory(s, exploreCategory.value))}
      categories={CATEGORIES}
      category={exploreCategory.value}
      subscribedIds={subscriptions.ids.value}
      onBack={back}
      onCategory={(c) => (exploreCategory.value = c)}
      onOpenShow={openShow}
      onToggleSubscribe={toggleSubscription}
    />
  );
}
