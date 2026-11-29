import type { Show } from "../shows.ts";
import { ShowRow, ShowRowSkeleton } from "./show_row.tsx";
import {
  CategoryChips,
  type ExploreStatus,
  type ShowActions,
} from "./shows_screen.tsx";
import { pulseTappedIcon } from "./pulse.ts";

/** Placeholder rows shown while the shows load. */
const SKELETONS = 6;

/** Explore, opened by "See all": every show to explore in the chosen category. */
export function ExploreScreen(
  {
    shows,
    status,
    categories,
    category,
    subscribedIds,
    onBack,
    onCategory,
    onOpenShow,
    onToggleSubscribe,
  }: ShowActions & {
    /** The shows in the chosen category. */
    shows: Show[];
    /** Those shows are being fetched, or couldn't be. */
    status?: ExploreStatus;
    categories: readonly string[];
    category: string;
    onBack: () => void;
    onCategory: (category: string) => void;
  },
) {
  return (
    <>
      <header class="sub-header" onClick={pulseTappedIcon}>
        <button
          type="button"
          class="circle transparent"
          aria-label="Back to Shows"
          onClick={onBack}
        >
          <i>arrow_back</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Search Explore"
        >
          <i>search</i>
        </button>
      </header>
      <div class="sub-title">
        <h1>Explore</h1>
      </div>
      <CategoryChips
        categories={categories}
        value={category}
        onChange={onCategory}
      />
      <main class="featured-list">
        {status === "error" && (
          <p class="section-empty">
            Couldn’t load shows to explore. Check your connection.
          </p>
        )}
        <ul aria-label="Explore podcasts" aria-busy={status === "loading"}>
          {status === "loading" &&
            Array.from(
              { length: SKELETONS },
              (_, i) => <ShowRowSkeleton key={i} />,
            )}
          {shows.map((s) => (
            <ShowRow
              key={s.id}
              show={s}
              meta={[s.category, s.cadence].filter(Boolean).join(" · ")}
              desc={s.blurb}
              subscribed={subscribedIds.has(s.id)}
              onOpen={() => onOpenShow(s)}
              onToggleSubscribe={() => onToggleSubscribe(s)}
            />
          ))}
        </ul>
      </main>
    </>
  );
}
