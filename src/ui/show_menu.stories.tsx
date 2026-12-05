import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { ShowMenu } from "./show_menu.tsx";
import { SHOW } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof ShowMenu> = {
  title: "Components/ShowMenu",
  component: ShowMenu,
  args: {
    show: SHOW,
    author: "Tidepool Audio",
    subscribed: false,
    notifying: false,
    unplayed: 12,
    onClose: fn(),
    onMarkAllPlayed: fn(),
    onToggleSubscribe: fn(),
    onToggleNotify: fn(),
    onShare: fn(),
  },
  argTypes: { show: { control: false } },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "420px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof ShowMenu>;

export const Default: Story = {};

/** Subscribed, with notifications on: the actions undo both. */
export const SubscribedAndNotifying: Story = {
  args: { subscribed: true, notifying: true },
};
