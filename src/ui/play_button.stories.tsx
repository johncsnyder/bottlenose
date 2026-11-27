import type { Decorator, Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { PlayButton } from "./play_button.tsx";

type Props = Parameters<typeof PlayButton>[0];

const meta: Meta<typeof PlayButton> = {
  title: "Components/PlayButton",
  component: PlayButton,
  args: {
    class: "large",
    playing: false,
    buffering: false,
    svgIcons: false,
    onToggle: fn(),
  },
  argTypes: {
    class: {
      control: "inline-radio",
      options: ["small", "medium", "large", "np-play"],
    },
  },
  // Tapping toggles the story's `playing`: the icon swaps with a scale-in and
  // the button flashes.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <PlayButton
        {...args}
        onToggle={() => {
          args.onToggle();
          update({ playing: !args.playing });
        }}
      />
    );
  },
};
export default meta;

type Story = StoryObj<typeof PlayButton>;

/** As in the mini player. */
export const Paused: Story = {};

export const Playing: Story = { args: { playing: true } };

/** Pulses while audio loads. */
export const Buffering: Story = { args: { playing: true, buffering: true } };

/** "np-play" takes its outlined look from Now Playing's transport row. */
const inTransport: Decorator = (Story) => (
  <div class="np-transport">
    <Story />
  </div>
);

/** The outlined Now Playing button, with the design's own play/pause glyphs. */
export const NowPlaying: Story = {
  args: { class: "np-play", svgIcons: true },
  decorators: [inTransport],
};

export const NowPlayingPlaying: Story = {
  args: { class: "np-play", svgIcons: true, playing: true },
  decorators: [inTransport],
};
