import type { Show } from "../shows.ts";
import { ShowRow } from "./show_row.tsx";
import { CategoryChips, type ShowActions } from "./shows_screen.tsx";
import { pulseTappedIcon } from "./pulse.ts";

/** Explore, opened by "See all": every show to explore in the chosen category. */
export function ExploreScreen(
  {
    shows,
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
        <ul aria-label="Explore podcasts">
          {shows.map((s) => (
            <ShowRow
              key={s.id}
              show={s}
              meta={`${s.category} · ${s.cadence}`}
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
