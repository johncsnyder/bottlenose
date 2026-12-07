import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { type TranscriptLine, TranscriptView } from "./transcript_view.tsx";
import { phone } from "./stories_frame.tsx";

type Props = Parameters<typeof TranscriptView>[0];

/** A made-up conversation, as paragraphs of words. */
const TALK: [string, string, string][] = [
  [
    "Priya Nair",
    "10:52",
    "So a case turns up at a school. What actually happens next?",
  ],
  [
    "Dr. Lena Okafor",
    "10:58",
    "The first job is working out who shared the room. Measles hangs in the air long after the person has left, so it isn’t only the classmates we look for. It’s the bus, the lunch hall, the waiting room.",
  ],
  ["Priya Nair", "11:17", "And then you call every one of those families?"],
  [
    "Dr. Lena Okafor",
    "11:21",
    "Every one. We ask two things: have you had it, and have you been vaccinated? Most people know the answer straight away. For the ones who don’t, we check the records with them, and that part takes the time.",
  ],
  [
    "Priya Nair",
    "13:00",
    "After the break: what it takes to trace one classroom.",
  ],
  [
    "Dr. Lena Okafor",
    "13:05",
    "Longer than anyone would like. A small team can be on the phones for days.",
  ],
];
let count = 0;
export const LINES: TranscriptLine[] = TALK.map(([speaker, at, text], i) => {
  const words = text.split(" ");
  const line = {
    speaker,
    at,
    first: count,
    words,
    breakBefore: i === 4 ? "Ad break · 1:16" : undefined,
  };
  count += words.length;
  return line;
});

const meta: Meta<typeof TranscriptView> = {
  title: "Components/TranscriptView",
  component: TranscriptView,
  args: { state: "ready", lines: LINES, current: 62, onSeek: fn() },
  argTypes: { lines: { control: false } },
  // Stands in for the app: a tapped word is the one being said. Laid out
  // as Now Playing does it, which gives the transcript the room that's left.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <div class="now-playing">
        <div class="np-body">
          <TranscriptView
            {...args}
            onSeek={(index) => {
              args.onSeek(index);
              update({ current: index });
            }}
          />
        </div>
      </div>
    );
  },
  parameters: { phoneHeight: "520px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof TranscriptView>;

/** Partway through: what's been said is dim, the word being said is lit. */
export const Default: Story = {};

/** The audio is longer than the episode should be: it may be out of step. */
export const OutOfStep: Story = {
  args: {
    note:
      "This audio runs 1:05 longer than the episode should. An ad may have been missed, so the transcript can be out of step after it.",
  },
};

export const Loading: Story = { args: { state: "loading", lines: [] } };

export const Failed: Story = { args: { state: "error", lines: [] } };
