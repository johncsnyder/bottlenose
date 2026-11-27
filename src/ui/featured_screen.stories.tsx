import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { CATEGORIES, inCategory } from "../shows.ts";
import { FeaturedScreen } from "./featured_screen.tsx";
import { FEATURED } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

type Props = Parameters<typeof FeaturedScreen>[0];

const meta: Meta<typeof FeaturedScreen> = {
  title: "Screens/Featured",
  component: FeaturedScreen,
  args: {
    shows: [],
    categories: CATEGORIES,
    category: "All",
    subscribedIds: new Set([FEATURED[1].id]),
    onBack: fn(),
    onCategory: fn(),
    onOpenShow: fn(),
    onToggleSubscribe: fn(),
  },
  argTypes: {
    shows: { control: false },
    subscribedIds: { control: false },
  },
  // Stands in for the app: lists the featured shows in the story's
  // `category`; the chips and subscribe buttons update the story.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <FeaturedScreen
        {...args}
        shows={FEATURED.filter((s) => inCategory(s, args.category))}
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

type Story = StoryObj<typeof FeaturedScreen>;

export const Default: Story = {};

export const OneCategory: Story = { args: { category: "Comedy" } };
