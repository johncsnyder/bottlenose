import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { phoneWidth } from "./stories_frame.tsx";
import { TransportControls } from "./transport_controls.tsx";

type Props = Parameters<typeof TransportControls>[0];
const SPEEDS = [0.8, 1, 1.25, 1.5, 1.75, 2];

const meta: Meta<typeof TransportControls> = {
  title: "Components/TransportControls",
  component: TransportControls,
  args: {
    playing: false,
    buffering: false,
    bufferingStyle: "pulse",
    speed: 1,
    hasNext: true,
    onOpenSpeed: fn(),
    onSkip: fn(),
    onTogglePlay: fn(),
    onNext: fn(),
  },
  argTypes: {
    bufferingStyle: { control: "inline-radio", options: ["pulse", "spinner"] },
    speed: { control: "select", options: SPEEDS },
  },
  // The play button toggles the story's `playing` and the speed button steps
  // through the speeds; skips and "next" are logged as actions.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <TransportControls
        {...args}
        onTogglePlay={() => {
          args.onTogglePlay();
          update({ playing: !args.playing });
        }}
        onOpenSpeed={() => {
          args.onOpenSpeed();
          // Stands in for the menu: goes on to the next speed.
          const next = (SPEEDS.indexOf(args.speed) + 1) % SPEEDS.length;
          update({ speed: SPEEDS[next] });
        }}
      />
    );
  },
  decorators: [phoneWidth],
};
export default meta;

type Story = StoryObj<typeof TransportControls>;

export const Paused: Story = {};

export const Playing: Story = { args: { playing: true } };

/** The play button pulses while audio loads. */
export const Buffering: Story = { args: { playing: true, buffering: true } };

/** The other buffering look: the play button's rim becomes a spinner. */
export const BufferingSpinner: Story = {
  args: { playing: true, buffering: true, bufferingStyle: "spinner" },
};

/** The speed button shows the current rate under its icon. */
export const FasterSpeed: Story = { args: { speed: 1.5 } };

export const SlowerSpeed: Story = { args: { speed: 0.8 } };

/** Nothing queued after this episode: "Next" is disabled. */
export const NoNext: Story = { args: { hasNext: false } };
