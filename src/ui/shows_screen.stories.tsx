import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { CATEGORIES, inCategory } from "../shows.ts";
import { ShowsScreen } from "./shows_screen.tsx";
import { FEATURED, SUBSCRIBED } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

type Props = Parameters<typeof ShowsScreen>[0];

const meta: Meta<typeof ShowsScreen> = {
  title: "Screens/Shows",
  component: ShowsScreen,
  args: {
    query: "",
    search: { status: "idle" },
    categories: CATEGORIES,
    category: "All",
    explore: [],
    mine: SUBSCRIBED,
    sort: "Recently updated",
    newByShow: new Map([["brief-hour", 1], ["night-shift", 3]]),
    subscribedIds: new Set(SUBSCRIBED.map((s) => s.id)),
    onQuery: fn(),
    onCategory: fn(),
    onNextSort: fn(),
    onSeeAll: fn(),
    onOpenShow: fn(),
    onToggleSubscribe: fn(),
  },
  argTypes: {
    explore: { control: false },
    mine: { control: false },
    newByShow: { control: false },
    subscribedIds: { control: false },
  },
  // Stands in for the app: Explore lists the featured shows in the story's
  // `category`; typing, the chips and subscribe buttons update the story.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <ShowsScreen
        {...args}
        explore={FEATURED.filter((s) => inCategory(s, args.category))}
        onQuery={(query) => {
          args.onQuery(query);
          update({ query });
        }}
        onCategory={(category) => {
          args.onCategory(category);
          update({ category });
        }}
        onToggleSubscribe={(show) => {
          args.onToggleSubscribe(show);
          const subscribedIds = new Set(args.subscribedIds);
          if (!subscribedIds.delete(show.id)) subscribedIds.add(show.id);
          update({ subscribedIds });
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof ShowsScreen>;

/** Explore above the user's shows. */
export const Default: Story = {};

export const ExploreCategory: Story = { args: { category: "Science" } };

/** A new user: nothing subscribed yet. */
export const NoSubscriptions: Story = {
  args: { mine: [], subscribedIds: new Set() },
};

const results = FEATURED.slice(0, 5).map((s) => ({
  ...s,
  author: "Tidepool Audio",
}));

/**
 * Typing replaces everything below the search box with directory results.
 * Until the first ones arrive, pulsing skeleton rows stand in for them.
 */
export const Searching: Story = {
  args: { query: "science", search: { status: "loading" } },
};

/** A new search while results are listed: they fade back until it finishes. */
export const SearchingAgain: Story = {
  args: { query: "science fic", search: { status: "loading", results } },
};

export const SearchResults: Story = {
  args: { query: "science", search: { status: "done", results } },
};

/** Results whose artwork is still loading stay skeletons until it's ready. */
export const SearchResultsArtLoading: Story = {
  args: {
    query: "science",
    search: {
      status: "done",
      results,
      waiting: new Set([results[1].id, results[3].id, results[4].id]),
    },
  },
};

export const SearchNoResults: Story = {
  args: { query: "zzzz", search: { status: "done", results: [] } },
};

export const SearchError: Story = {
  args: { query: "science", search: { status: "error" } },
};
