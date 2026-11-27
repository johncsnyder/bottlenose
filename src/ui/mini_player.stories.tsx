import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { MiniPlayer } from "./mini_player.tsx";
import { EPISODE, showOf } from "./stories_data.ts";
import { phoneWidth } from "./stories_frame.tsx";

type Props = Parameters<typeof MiniPlayer>[0];

const meta: Meta<typeof MiniPlayer> = {
  title: "Components/MiniPlayer",
  component: MiniPlayer,
  args: {
    episode: EPISODE,
    show: showOf(EPISODE),
    playing: false,
    buffering: false,
    onOpen: fn(),
    onSkipBack: fn(),
    onTogglePlay: fn(),
  },
  argTypes: { show: { control: false } },
  // The play button toggles the story's `playing`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <MiniPlayer
        {...args}
        onTogglePlay={() => {
          args.onTogglePlay();
          update({ playing: !args.playing });
        }}
      />
    );
  },
  decorators: [phoneWidth],
};
export default meta;

type Story = StoryObj<typeof MiniPlayer>;

export const Paused: Story = {};

export const Playing: Story = { args: { playing: true } };

export const Buffering: Story = { args: { playing: true, buffering: true } };

/** Not started: no progress along the bottom edge. */
export const NotStarted: Story = {
  args: { episode: { ...EPISODE, progress: 0 } },
};

/** A long title is cut off rather than wrapped. */
export const LongTitle: Story = {
  args: {
    episode: {
      ...EPISODE,
      title:
        "Everything you wanted to know about orchards but were afraid to ask",
    },
  },
};
