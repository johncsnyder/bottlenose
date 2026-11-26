import type { Decorator, Meta, StoryObj } from "@storybook/preact-vite";
import { useState } from "preact/hooks";
import { PlayButton } from "./play_button.tsx";

const meta: Meta<typeof PlayButton> = {
  title: "PlayButton",
  component: PlayButton,
  args: { class: "large", playing: false, buffering: false, svgIcons: false },
  argTypes: {
    class: {
      control: "inline-radio",
      options: ["small", "medium", "large", "np-play"],
    },
    onToggle: { action: "toggle" },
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

/** Tap to toggle: the icon swaps with a scale-in and the button flashes. */
export const Interactive: Story = {
  render: (args) => {
    const [playing, setPlaying] = useState(false);
    return (
      <PlayButton
        {...args}
        playing={playing}
        onToggle={() => setPlaying(!playing)}
      />
    );
  },
};
