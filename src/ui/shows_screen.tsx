import type { ComponentChildren } from "preact";
import type { Show } from "../shows.ts";
import { Chips } from "./chips.tsx";
import { pulseTappedIcon } from "./pulse.ts";
import { ShowArt } from "./show_art.tsx";
import { ShowRow, ShowRowSkeleton } from "./show_row.tsx";
import { SubscribeButton } from "./subscribe_button.tsx";

/** Placeholder rows shown while a search has no results yet. */
const SEARCH_SKELETONS = 5;

/**
 * Where a podcast directory search stands. While one loads, `results` are
 * those of the search before it, if any: they stay listed, faded. With none,
 * skeleton rows stand in for the results to come.
 *
 * `waiting` holds the ids of results whose artwork is still loading: each is
 * drawn as a skeleton row until it's ready.
 */
export type SearchState =
  | { status: "idle" }
  | { status: "loading"; results?: Show[]; waiting?: ReadonlySet<string> }
  | { status: "done"; results: Show[]; waiting?: ReadonlySet<string> }
  | { status: "error" };

/** The shows to explore are being fetched, or couldn't be. */
export type ExploreStatus = "loading" | "error";

/** What the screens that list shows need to know and do about each one. */
export interface ShowActions {
  /** Shows the user subscribes to. */
  subscribedIds: ReadonlySet<string>;
  onOpenShow: (show: Show) => void;
  onToggleSubscribe: (show: Show) => void;
}

/** The category chips in the Explore section and on the Explore screen. */
export function CategoryChips(
  { categories, value, onChange }: {
    categories: readonly string[];
    value: string;
    onChange: (category: string) => void;
  },
) {
  return (
    <Chips
      label="Categories"
      options={categories.map((c) => ({ id: c, label: c }))}
      value={value}
      onChange={onChange}
    />
  );
}

/** Placeholder cards shown while the shows to explore load. */
const EXPLORE_SKELETONS = 3;

/**
 * Shows tab: a search box, then Explore (popular shows) and the user's own
 * shows (in the order the button beside their heading names; pressing it
 * goes on to the next order), or, once something is typed, only the directory's results for it.
 */
export function ShowsScreen(
  {
    query,
    search,
    categories,
    category,
    explore,
    exploreStatus,
    mine,
    sort,
    newByShow,
    subscribedIds,
    onQuery,
    onNextSort,
    onCategory,
    onSeeAll,
    onOpenShow,
    onToggleSubscribe,
  }: ShowActions & {
    /** The search box's text. */
    query: string;
    search: SearchState;
    categories: readonly string[];
    category: string;
    /** The first shows to explore in the chosen category. */
    explore: Show[];
    /** Those shows are being fetched, or couldn't be. */
    exploreStatus?: ExploreStatus;
    /** The shows the user subscribes to, in the order to list them. */
    mine: Show[];
    /** What that order is called ("Recently updated"). */
    sort: string;
    /** Unplayed new episodes, by show id. */
    newByShow: ReadonlyMap<string, number>;
    onQuery: (query: string) => void;
    onCategory: (category: string) => void;
    /** Lists the user's shows in the next order, of those there are. */
    onNextSort: () => void;
    /** Opens the Explore screen. */
    onSeeAll: () => void;
  },
) {
  const searching = query.trim() !== "";
  // A search is loading with the last search's results still listed.
  const stale = searching && search.status === "loading" &&
    !!search.results?.length;
  return (
    <>
      <header class="screen-header" onClick={pulseTappedIcon}>
        <h1>Shows</h1>
        <span class="max" />
        {/* Nothing in it yet: out of use until there is. */}
        <button
          type="button"
          class="circle transparent"
          aria-label="More options"
          disabled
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
            onInput={(ev) => onQuery(ev.currentTarget.value)}
          />
          {query && (
            <button
              type="button"
              class="circle small"
              aria-label="Clear search"
              onClick={() => onQuery("")}
            >
              <i>close</i>
            </button>
          )}
        </div>
      </div>

      <main class={stale ? "shows-list searching" : "shows-list"}>
        {searching
          ? (
            <SearchResults
              search={search}
              subscribedIds={subscribedIds}
              onOpenShow={onOpenShow}
              onToggleSubscribe={onToggleSubscribe}
            />
          )
          : categories.length > 0 && (
            <section class="no-margin" aria-labelledby="explore-h">
              <div class="section-heading">
                <h2 id="explore-h">Explore</h2>
                <a
                  class="see-all"
                  href="#explore"
                  onClick={(ev) => {
                    ev.preventDefault();
                    onSeeAll();
                  }}
                >
                  See all
                </a>
              </div>
              <CategoryChips
                categories={categories}
                value={category}
                onChange={onCategory}
              />
              {exploreStatus === "error" && (
                <p class="section-empty">
                  Couldn’t load shows to explore. Check your connection.
                </p>
              )}
              <div class="explore-row" aria-busy={exploreStatus === "loading"}>
                {exploreStatus === "loading" &&
                  Array.from({ length: EXPLORE_SKELETONS }, (_, i) => (
                    <div
                      key={i}
                      class="explore-card explore-card-skeleton"
                      aria-hidden="true"
                    >
                      <span class="skeleton-art" />
                      <span class="skeleton-line long" />
                      <span class="skeleton-line short" />
                    </div>
                  ))}
                {explore.map((s) => (
                  <div key={s.id} class="explore-card">
                    <ShowArt show={s} class="explore">
                      <SubscribeButton
                        name={s.name}
                        subscribed={subscribedIds.has(s.id)}
                        class="on-art"
                        onToggle={() => onToggleSubscribe(s)}
                      />
                    </ShowArt>
                    {/* Its ::after covers the card, so the whole card opens it. */}
                    <ShowLink
                      show={s}
                      class="explore-name card-link"
                      onOpen={onOpenShow}
                    >
                      {s.name}
                    </ShowLink>
                    <div class="explore-cat">{s.category}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

        {!searching && (
          <section class="no-margin your-shows" aria-labelledby="mine-h">
            <div class="section-heading">
              <div class="heading-with-count">
                <h2 id="mine-h">Your shows</h2>
                <span>{mine.length}</span>
              </div>
              <button
                type="button"
                class="transparent sort-button"
                aria-label={`Sorted: ${sort}. Change the order`}
                onClick={(ev) => {
                  pulseTappedIcon(ev);
                  onNextSort();
                }}
              >
                <i>sort</i>
                <span>{sort}</span>
              </button>
            </div>
            <div class="show-grid">
              {mine.map((s) => {
                const n = newByShow.get(s.id) ?? 0;
                return (
                  <ShowLink
                    key={s.id}
                    show={s}
                    class="show-tile"
                    onOpen={onOpenShow}
                  >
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
            {mine.length === 0 && (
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

/** Directory results for the search box, in place of everything else. */
function SearchResults(
  { search, subscribedIds, onOpenShow, onToggleSubscribe }: ShowActions & {
    search: SearchState;
  },
) {
  const listing = search.status === "done" || search.status === "loading";
  const results = listing ? search.results ?? [] : [];
  const waiting = listing ? search.waiting : undefined;
  return (
    <section
      class="no-margin"
      aria-label="Search results"
      aria-busy={search.status === "loading"}
    >
      {search.status === "error" && (
        <p class="section-empty">
          Couldn’t search right now. Check your connection and try again.
        </p>
      )}
      {search.status === "done" && results.length === 0 && (
        <p class="section-empty">No podcasts found.</p>
      )}
      {search.status === "loading" && results.length === 0 && (
        <div class="featured-list">
          <ul aria-label="Searching">
            {Array.from(
              { length: SEARCH_SKELETONS },
              (_, i) => <ShowRowSkeleton key={i} />,
            )}
          </ul>
        </div>
      )}
      {results.length > 0 && (
        <div class="featured-list">
          <ul aria-label="Podcasts">
            {results.map((s) =>
              waiting?.has(s.id) ? <ShowRowSkeleton key={s.id} /> : (
                <ShowRow
                  key={s.id}
                  show={s}
                  meta={s.category}
                  desc={s.author}
                  subscribed={subscribedIds.has(s.id)}
                  onOpen={() => onOpenShow(s)}
                  onToggleSubscribe={() => onToggleSubscribe(s)}
                />
              )
            )}
          </ul>
        </div>
      )}
    </section>
  );
}

/** A link that opens `show`'s page. */
function ShowLink(
  { show, class: cls, onOpen, children }: {
    show: Show;
    class: string;
    onOpen: (show: Show) => void;
    children: ComponentChildren;
  },
) {
  return (
    <a
      class={cls}
      href={`#show-${encodeURIComponent(show.id)}`}
      onClick={(ev) => {
        ev.preventDefault();
        onOpen(show);
      }}
    >
      {children}
    </a>
  );
}
