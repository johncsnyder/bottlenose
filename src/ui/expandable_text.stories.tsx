import type { Meta, StoryObj } from "@storybook/preact-vite";
import { ExpandableText } from "./expandable_text.tsx";

const meta: Meta<typeof ExpandableText> = {
  title: "ExpandableText",
  component: ExpandableText,
  decorators: [
    (Story) => (
      <div style={{ width: "22rem" }}>
        <Story />
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof ExpandableText>;

/** More than three lines: clamped, with a "Show more" toggle. */
export const Long: Story = {
  args: {
    text:
      "Short, surprising science for curious people. Each episode answers one everyday question in about fifteen minutes: why onions make you cry, how tides know when to turn, what a clone apple tastes like, and whether your houseplants can hear you. Hosted by two former lab technicians who still miss the centrifuge.",
  },
};

/** Fits in three lines, so there's no toggle. */
export const Short: Story = {
  args: { text: "One big story each week, told in depth." },
};
