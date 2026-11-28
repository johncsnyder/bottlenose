import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { notesFromText } from "../episodes.ts";
import { ExpandableText } from "./expandable_text.tsx";

type Props = Parameters<typeof ExpandableText>[0];

const LONG = notesFromText(
  "Short, surprising science for curious people. Each episode answers one everyday question in about fifteen minutes: why onions make you cry, how tides know when to turn, what a clone apple tastes like, and whether your houseplants can hear you. Hosted by two former lab technicians who still miss the centrifuge.",
);

const meta: Meta<typeof ExpandableText> = {
  title: "Components/ExpandableText",
  component: ExpandableText,
  args: { blocks: LONG, open: false, onToggle: fn() },
  // The toggle flips the story's `open`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <ExpandableText
        {...args}
        onToggle={() => {
          args.onToggle();
          update({ open: !args.open });
        }}
      />
    );
  },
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
export const Long: Story = {};

export const LongOpen: Story = { args: { open: true } };

/** Fits in three lines, so there's no toggle. */
export const Short: Story = {
  args: { blocks: notesFromText("One big story each week, told in depth.") },
};

/** Paragraphs, a list and a link, as a feed's description may have. */
export const Formatted: Story = {
  args: {
    open: true,
    blocks: notesFromText(
      "Short, surprising science for curious people.\n\nIn each episode:\n• One everyday question\n• About fifteen minutes\n\nMore at https://example.com/pocket.",
    ),
  },
};
