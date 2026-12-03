import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { SleepMenu } from "./sleep_menu.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof SleepMenu> = {
  title: "Components/SleepMenu",
  component: SleepMenu,
  args: {
    minutes: [5, 15, 30, 45, 60],
    atEpisodeEnd: false,
    onClose: fn(),
    onMinutes: fn(),
    onEpisodeEnd: fn(),
    onOff: fn(),
  },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "520px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof SleepMenu>;

/** No timer set. */
export const Off: Story = {};

/** A timed one running: when it stops, and the way to turn it off. */
export const Running: Story = { args: { left: 872 } };

/** Set to stop when the episode ends. */
export const AtEpisodeEnd: Story = { args: { atEpisodeEnd: true } };
