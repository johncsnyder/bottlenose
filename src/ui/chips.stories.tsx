import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { FILTERS } from "../episodes.ts";
import { CATEGORIES } from "../shows.ts";
import { Chips } from "./chips.tsx";

type Props = Parameters<typeof Chips<string>>[0];

const categories = CATEGORIES.map((c) => ({ id: c, label: c }));

const meta: Meta<Props> = {
  title: "Components/Chips",
  component: Chips,
  args: {
    label: "Filter episodes",
    options: FILTERS,
    value: "all",
    onChange: fn(),
  },
  // Clicking a chip selects it by updating the story's `value`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <Chips
        {...args}
        onChange={(value) => {
          args.onChange(value);
          update({ value });
        }}
      />
    );
  },
};
export default meta;

type Story = StoryObj<Props>;

/** The Inbox filters. */
export const Filters: Story = {};

/** Explore's categories. */
export const Categories: Story = {
  args: { label: "Categories", options: categories, value: "All" },
};

/** In a narrow space the row scrolls sideways. */
export const Scrolling: Story = {
  args: { label: "Categories", options: categories, value: "All" },
  decorators: [
    (Story) => (
      <div style={{ width: "18rem" }}>
        <Story />
      </div>
    ),
  ],
};
