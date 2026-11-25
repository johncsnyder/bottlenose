import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { searchPodcasts } from "./directory.ts";
import { toggleSubscription } from "./library.ts";
import { back, pushView } from "./nav.ts";
import { ShowArt } from "./show_art.tsx";
import { openShow } from "./show_detail.tsx";
import {
  CATEGORIES,
  FEATURED,
  inCategory,
  matchesQuery,
  type Show,
} from "./shows.ts";
import {
  exploreCategory,
  featuredOpen,
  findShow,
  newByShow,
  showsQuery,
  subscriptions,
} from "./state.ts";

/** Wait this long after typing stops before searching the directory. */
const SEARCH_DELAY_MS = 400;

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; results: Show[] }
  | { status: "error" };

/** Debounced podcast directory search for `query`. */
function useDirectorySearch(query: string): SearchState {
  const [state, setState] = useState<SearchState>({ status: "idle" });
  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setState({ status: "idle" });
      return;
    }
    setState({ status: "loading" });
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

export function openFeatured(): void {
  featuredOpen.value = true;
  pushView(() => (featuredOpen.value = false));
}

/** Shows tab: search, Explore (featured shows), and the user's shows. */
export function ShowsScreen() {
  if (featuredOpen.value) return <FeaturedScreen />;

  const query = showsQuery.value;
  const searching = query.trim() !== "";
  const search = useDirectorySearch(query);
  const explore = FEATURED.filter((s) => inCategory(s, exploreCategory.value));
  const subscribed = [...subscriptions.ids.value]
    .map(findShow)
    .filter((s): s is Show => !!s);
  const mine = subscribed.filter((s) => matchesQuery(s, query));

  return (
    <>
      <header class="screen-header">
        <h1>Shows</h1>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
        >
          <i>more_vert</i>
        </button>
      </header>

      <div class="show-search">
        <div class={query ? "show-search-box active" : "show-search-box"}>
          <i aria-hidden="true">search</i>
          <input
            type="search"
            aria-label="Search podcasts"
            placeholder="Search podcasts, topics, hosts"
            value={query}
            onInput={(ev) => (showsQuery.value = ev.currentTarget.value)}
          />
          {query && (
            <button
              type="button"
              class="circle small"
              aria-label="Clear search"
              onClick={() => (showsQuery.value = "")}
            >
              <i>close</i>
            </button>
          )}
        </div>
      </div>

      <main class="shows-list">
        {searching
          ? <SearchResults search={search} />
          : (
            <section class="no-margin" aria-labelledby="explore-h">
              <div class="section-heading">
                <h2 id="explore-h">Explore</h2>
                <a
                  class="see-all"
                  href="#featured"
                  onClick={(ev) => {
                    ev.preventDefault();
                    openFeatured();
                  }}
                >
                  See all
                </a>
              </div>
              <div class="section-sub">Featured</div>
              <CategoryChips />
              <div class="explore-row">
                {explore.map((s) => (
                  <div key={s.id} class="explore-card">
                    <ShowArt show={s} class="explore">
                      <SubscribeButton show={s} class="on-art" />
                    </ShowArt>
                    {/* Its ::after covers the card, so the whole card opens it. */}
                    <ShowLink show={s} class="explore-name card-link">
                      {s.name}
                    </ShowLink>
                    <div class="explore-cat">{s.category}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

        {(!searching || mine.length > 0) && (
          <section class="no-margin your-shows" aria-labelledby="mine-h">
            <div class="section-heading">
              <div class="heading-with-count">
                <h2 id="mine-h">Your shows</h2>
                <span>{subscribed.length}</span>
              </div>
              <button type="button" class="transparent sort-button">
                <i>sort</i>
                <span>Recently updated</span>
              </button>
            </div>
            <div class="show-grid">
              {mine.map((s) => {
                const n = newByShow.value.get(s.id) ?? 0;
                return (
                  <ShowLink key={s.id} show={s} class="show-tile">
                    <ShowArt show={s} class="tile">
                      {n > 0 && (
                        <span class="new-badge" aria-label={`${n} new`}>
                          {n}
                        </span>
                      )}
                    </ShowArt>
                    <div class="show-tile-name">{s.name}</div>
                  </ShowLink>
                );
              })}
            </div>
            {subscribed.length === 0 && (
              <p class="section-empty">
                Search above to find podcasts and add them here.
              </p>
            )}
          </section>
        )}
      </main>
    </>
  );
}

/** "See all" for Explore: the full featured list in the chosen category. */
function FeaturedScreen() {
  const shows = FEATURED.filter((s) => inCategory(s, exploreCategory.value));
  return (
    <>
      <header class="sub-header">
        <button
          type="button"
          class="circle transparent"
          aria-label="Back to Shows"
          onClick={back}
        >
          <i>arrow_back</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Search featured shows"
        >
          <i>search</i>
        </button>
      </header>
      <div class="sub-title">
        <div class="eyebrow">Explore</div>
        <h1>Featured</h1>
      </div>
      <CategoryChips />
      <main class="featured-list">
        <ul aria-label="Featured podcasts">
          {shows.map((s) => (
            <ShowRow
              key={s.id}
              show={s}
              meta={`${s.category} · ${s.cadence}`}
              desc={s.blurb}
            />
          ))}
        </ul>
      </main>
    </>
  );
}

/** Directory results for the search box, in place of Explore. */
function SearchResults({ search }: { search: SearchState }) {
  return (
    <section
      class="no-margin"
      aria-labelledby="results-h"
      aria-busy={search.status === "loading"}
    >
      <div class="section-heading">
        <h2 id="results-h">Podcasts</h2>
      </div>
      {search.status === "loading" && <p class="section-empty">Searching…</p>}
      {search.status === "error" && (
        <p class="section-empty">
          Couldn’t search right now. Check your connection and try again.
        </p>
      )}
      {search.status === "done" && search.results.length === 0 && (
        <p class="section-empty">No podcasts found.</p>
      )}
      {search.status === "done" && search.results.length > 0 && (
        <div class="featured-list">
          <ul aria-label="Search results">
            {search.results.map((s) => (
              <ShowRow key={s.id} show={s} meta={s.category} desc={s.author} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A list row: artwork, text, and a subscribe button. */
function ShowRow(
  { show, meta, desc }: { show: Show; meta: string; desc?: string },
) {
  return (
    <li>
      <ShowLink show={show} class="featured-main">
        <ShowArt show={show} class="featured" />
        <div class="featured-text">
          <div class="featured-meta">{meta}</div>
          <div class="featured-name">{show.name}</div>
          {desc && <div class="featured-desc">{desc}</div>}
        </div>
      </ShowLink>
      <SubscribeButton show={show} class="row" />
    </li>
  );
}

/** A link that opens `show`'s page. */
function ShowLink(
  { show, class: cls, children }: {
    show: Show;
    class: string;
    children: ComponentChildren;
  },
) {
  return (
    <a
      class={cls}
      href={`#show-${encodeURIComponent(show.id)}`}
      onClick={(ev) => {
        ev.preventDefault();
        openShow(show);
      }}
    >
      {children}
    </a>
  );
}

function CategoryChips() {
  return (
    <div class="filter-chips" role="group" aria-label="Categories">
      {CATEGORIES.map((c) => {
        const on = exploreCategory.value === c;
        return (
          <button
            type="button"
            key={c}
            class={on ? "chip selected" : "chip"}
            aria-pressed={on}
            onClick={() => (exploreCategory.value = c)}
          >
            {c}
          </button>
        );
      })}
    </div>
  );
}

function SubscribeButton(
  { show, class: cls }: { show: Show; class: "on-art" | "row" },
) {
  const on = subscriptions.ids.value.has(show.id);
  return (
    <button
      type="button"
      class={`circle subscribe ${cls}${on ? " on" : ""}`}
      aria-label={`${on ? "Unsubscribe from" : "Subscribe to"} ${show.name}`}
      aria-pressed={on}
      onClick={() => toggleSubscription(show)}
    >
      <i>{on ? "check" : "add"}</i>
    </button>
  );
}
