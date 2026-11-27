import type { Meta, StoryObj } from "@storybook/preact-vite";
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
    bufferingStyle: "pulse",
    onToggle: fn(),
  },
  argTypes: {
    bufferingStyle: { control: "inline-radio", options: ["pulse", "spinner"] },
    class: {
      control: "inline-radio",
      options: ["plain", "small", "medium", "large"],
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

export const Paused: Story = {};

/** As in the mini player: just the icon, with no filled circle. */
export const Plain: Story = { args: { class: "plain" } };

export const PlainPlaying: Story = { args: { class: "plain", playing: true } };

export const Playing: Story = { args: { playing: true } };

/** Pulses while audio loads. */
export const Buffering: Story = { args: { playing: true, buffering: true } };

/** The other buffering look: the rim becomes a spinner around a smaller disc. */
export const BufferingSpinner: Story = {
  args: { playing: true, buffering: true, bufferingStyle: "spinner" },
};

/** With no circle, the spinner is a ring round the icon. */
export const PlainBufferingSpinner: Story = {
  args: {
    class: "plain",
    playing: true,
    buffering: true,
    bufferingStyle: "spinner",
  },
};
