import type { Show } from "../shows.ts";
import { ShowRow } from "./show_row.tsx";
import { CategoryChips, type ShowActions } from "./shows_screen.tsx";

/** "See all" for Explore: the full featured list in the chosen category. */
export function FeaturedScreen(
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
    /** Featured shows in the chosen category. */
    shows: Show[];
    categories: readonly string[];
    category: string;
    onBack: () => void;
    onCategory: (category: string) => void;
  },
) {
  return (
    <>
      <header class="sub-header">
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
          aria-label="Search featured shows"
        >
          <i>search</i>
        </button>
      </header>
      <div class="sub-title">
        <div class="eyebrow">Explore</div>
        <h1>Featured</h1>
      </div>
      <CategoryChips
        categories={categories}
        value={category}
        onChange={onCategory}
      />
      <main class="featured-list">
        <ul aria-label="Featured podcasts">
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
