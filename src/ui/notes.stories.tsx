import type { Meta, StoryObj } from "@storybook/preact-vite";
import { notesFromText } from "../episodes.ts";
import { Notes } from "./notes.tsx";
import { NOTES } from "./stories_data.ts";
import { phoneWidth } from "./stories_frame.tsx";

const meta: Meta<typeof Notes> = {
  title: "Components/Notes",
  component: Notes,
  args: { blocks: NOTES },
  argTypes: { blocks: { control: false } },
  decorators: [phoneWidth],
};
export default meta;

type Story = StoryObj<typeof Notes>;

/** Paragraphs, a heading, bullet and numbered lists, bold, italics and links. */
export const Formatted: Story = {};

/**
 * Notes that arrive as plain text: blank lines make paragraphs, lines that
 * start with a bullet make a list, and web addresses become links.
 */
export const FromPlainText: Story = {
  args: {
    blocks: notesFromText(
      "One everyday question, answered in about fifteen minutes.\n\nIn this episode:\n• What happens inside a cut onion\n• Why chilling it helps\n\nSubscribe at https://example.com/pocket or write to us.\nNew episodes every Tuesday.",
    ),
  },
};
