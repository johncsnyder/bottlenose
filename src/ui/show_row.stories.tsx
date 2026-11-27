import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { ShowRow, ShowRowSkeleton } from "./show_row.tsx";
import { FEATURED } from "./stories_data.ts";

type Props = Parameters<typeof ShowRow>[0];
const show = FEATURED[0];

const meta: Meta<typeof ShowRow> = {
  title: "Components/ShowRow",
  component: ShowRow,
  args: {
    show,
    meta: `${show.category} · ${show.cadence}`,
    desc: show.blurb,
    subscribed: false,
    onOpen: fn(),
    onToggleSubscribe: fn(),
  },
  argTypes: { show: { control: false } },
  // The button toggles the story's `subscribed`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <ShowRow
        {...args}
        onToggleSubscribe={() => {
          args.onToggleSubscribe();
          update({ subscribed: !args.subscribed });
        }}
      />
    );
  },
  decorators: [
    // The list Explore and search results put their rows in.
    (Story) => (
      <div class="featured-list" style={{ width: "412px", maxWidth: "100vw" }}>
        <ul>
          <Story />
        </ul>
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof ShowRow>;

/** As in Explore: category and cadence above, the pitch below. */
export const Default: Story = {};

export const Subscribed: Story = { args: { subscribed: true } };

/** As in search results: the category above, the author below. */
export const SearchResult: Story = {
  args: { meta: "Science", desc: "Tidepool Audio" },
};

export const NoDescription: Story = { args: { desc: undefined } };

/** The pulsing placeholder shown while shows load. */
export const Skeleton: Story = { render: () => <ShowRowSkeleton /> };
